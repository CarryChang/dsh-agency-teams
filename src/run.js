/** Stage scheduler. Only real host notifications identify running children. */
import { randomUUID } from 'node:crypto'
import { library } from './catalog.js'
import { query } from './tool.js'
import { byId,teams } from './core.js'
import { customStages,field } from './personal.js'
import { route } from './intent.js'

const terminal=new Set(['completed','cancelled','blocked'])
const pending=new Set(['submitted','running'])
const states=['pass','fail','blocked']

/** Construct a run without starting an agent or writing any project files.
 * @param {object} args Tool request.
 * @param {object} lib Workspace settings.
 * @param {object} last Most recent run of this session.
 * @param {object} native Available model-invocable skills.
 * @returns {object} Pinned stages and role versions.
 */
export function createRun(args,lib,last,native){
  const task=field(args.task,4000)
  const choice=route(task,{...lib,policy:'smart'},last)
  if((args.team||args.members)&&choice.clarify&&!choice.off) Object.assign(choice,{intent:'work',readOnly:false,reason:'用户指定团队'})
  if(choice.off||choice.readOnly||choice.intent==='recommend'||lib.policy==='recommend') throw Error('仅推荐模式，请使用 plan，无需启动任务')
  if(last&&!terminal.has(last.state)) throw Error('本会话已有未结束任务，请用 status 查看，继续或取消后再启动')
  const team=args.team||(args.members?undefined:choice.team)
  const personal=[...lib.flows,...lib.roles].find(item=>item.id===team)
  const template=teams.find(t=>t.id===team)
  const parallel=args.parallel!==false&&choice.parallel!==false
  let stages
  if(personal) stages=customStages(personal,lib)
  else {
    if(team&&!template&&!byId.has(team)) throw Error('团队不存在，请使用 recommend 重新选择')
    const members=args.members||byId.get(team)?.id
    const prepared=query({action:'prepare',task,team:template?.id,members,mode:args.mode,parallel})
    stages=prepared.stages
  }
  const ids=new Set(stages.flatMap(s=>s.jobs.map(j=>j.id)))
  const name=personal?.name||template?.name||byId.get(team)?.name||'自选团队'
  for(const stage of stages){
    stage.retries=0
    stage.attempts=[]
    for(const job of stage.jobs){
      const prefix='总目标：'+task+'\n'
      if(job.prompt.startsWith(prefix)) job.prompt=job.prompt.slice(prefix.length)
      const matched=library.filter(m=>job.methods.includes(m.title)||m.skills.includes(byId.get(job.id)?.method)).flatMap(m=>m.skills)
      job.skills=[...new Set([...(job.skills||[]),...matched.filter(n=>native.some(sk=>sk.name===n))])]
      const missing=job.skills?.filter(skill=>!native.some(s=>s.name===skill))
      if(missing?.length) throw Error('当前会话缺少可调用的原生技能：'+missing.join('、')+'。请先检查预设和权限')
      job.name=job.name||byId.get(job.id)?.name
      job.writes=[...(job.writes||[])]
      job.verification=['self','peer','lead'].includes(job.verification)?job.verification:'self'
      job.state='pending'
      job.key='expert-'+randomUUID().slice(0,12)
    }
  }
  return {id:randomUUID(),team:team||'custom',name,version:personal?.version,mode:args.mode||'micro',
    parallel:parallel&&ids.size>1,previous:choice.previous,reason:choice.reason,stages,index:0,state:'running',created:Date.now()}
}

/** Current stage as seen by the lead, with exact native call arguments.
 * @param {object} run Saved task.
 * @param {object} runtime Live tool visibility and capacity.
 * @returns {object} Pending work, evidence and controls.
 */
export function status(run,runtime){
  if(!run) return {state:'empty'}
  const s=run.stages[run.index]
  const verification=s.jobs.reduce((tier,job)=>tier==='lead'||job.verification==='lead'?'lead':tier==='peer'||job.verification==='peer'?'peer':'self','self')
  const current={runId:run.id,revision:run.rev,name:run.name,reason:run.reason,vote:run.vote,verification,state:run.state,stage:s.stage,total:run.stages.length,
    title:s.title,input:s.input,check:s.check,attempts:s.attempts,previousEvidence:run.stages[run.index-1]?.attempts.at(-1)?.evidence,
    results:s.jobs.map(j=>({id:j.id,expert:j.name,state:j.state,child:j.child,skills:j.skills,methods:j.methods,verification:j.verification,writes:j.writes}))}
  if(run.state!=='running') return current
  const canDelegate=run.parallel&&runtime.available>0&&!s.leadOnly
  const jobs=s.jobs.filter(j=>j.state==='pending')
  const tool=runtime.tools?.includes('subagent')?'subagent':null
  return {...current,leadOnly:s.leadOnly,tool:canDelegate?tool:null,capacity:runtime.available,
    jobs:jobs.map(j=>({id:j.id,name:j.key,description:j.description,prompt:j.prompt,skills:j.skills})),
    instruction:'主 Agent 完成主责步骤和未委派部分。用 skill 按名称加载已绑定的可用技能。'+
      (canDelegate&&tool?'可用 dispatch 派发只读并行任务，传 runId、stage、revision 和必要的 context。程序模式用原生 subagent 绑定，保留 name。':'当前由主 Agent 处理待办。')+
      '已派发的任务等待宿主完成通知，不轮询。核对实际产物后用 review 传 runId、stage、revision、verdict 和 evidence。失败可传 target 指定返工的专家 ID。'}
}

function active(run){
  if(!run||run.state!=='running') throw Error('任务不在执行中，请先查看状态')
  return run.stages[run.index]
}

/** Reject stale buttons or responses and require a specific Session run.
 * @param {object} run Most recent task.
 * @param {object} args Correlation fields.
 */
export function checkRevision(run,args){
  if(!run||args.runId!==run.id||args.revision!==run.rev) throw Error('任务版本已变化，请用 status 获取最新状态')
}

/** Apply an evidenced review. Only rejected work is reopened.
 * @param {object} run Latest task, mutated before persistence.
 * @param {object} args Review decision and evidence.
 */
export function review(run,args){
  checkRevision(run,args)
  const s=active(run)
  if(s.stage!==args.stage||!states.includes(args.verdict)) throw Error('请核对阶段和 pass、fail 或 blocked 结论')
  if(s.jobs.some(j=>pending.has(j.state))&&args.verdict!=='blocked') throw Error('仍有子任务尚未返回，不能提前验收')
  const evidence=field(args.evidence,1200)
  const tier=s.jobs.some(job=>job.verification==='lead')?'lead':s.jobs.some(job=>job.verification==='peer')?'peer':'self'
  const minimum=tier==='lead'?24:tier==='peer'?12:6
  if(evidence.length<minimum||/^(通过|完成|ok|done|pass|已完成|成功|无)$/i.test(evidence)) throw Error('请给出符合验证等级的产物位置、检查方法和观察结果')
  if(tier==='lead'&&args.verifier!=='lead') throw Error('该阶段需要 lead 验证者提交验收')
  if(args.target&&!s.jobs.some(j=>j.id===args.target)) throw Error('返工对象不属于当前阶段')
  if(args.verdict==='pass'&&s.jobs.some(j=>j.state==='failed'||j.state==='unknown')) throw Error('有失败或状态未知的任务，请先核实并提交返工或阻塞记录')
  s.attempts.push({at:Date.now(),verdict:args.verdict,evidence,target:args.target})
  if(args.verdict==='pass'){
    for(const job of s.jobs) job.state='accepted'
    if(run.index+1===run.stages.length) run.state='completed'
    else run.index++
    return
  }
  if(args.verdict==='blocked'||s.retries>=3){run.state='blocked';return}
  s.retries++
  for(const job of s.jobs){
    if(args.target&&job.id!==args.target&&!['failed','unknown'].includes(job.state)) {
      if(job.state==='returned') job.state='retained'
      continue
    }
    job.state='pending'
    job.key='expert-'+randomUUID().slice(0,12)
    delete job.outcome
    delete job.child
    delete job.execution
  }
}

/** Pause or cancel future dispatch only. Running children stay under native controls.
 * @param {object} run Current task.
 * @param {string} action Requested transition.
 */
export function transition(run,action){
  if(action==='pause'&&run.state==='running') run.state='paused'
  else if(action==='resume'&&run.state==='paused') run.state='running'
  else if(action==='cancel'&&['running','paused'].includes(run.state)) run.state='cancelled'
  else throw Error('任务状态不允许该操作，请刷新')
}

/** Claim each job before launching through DSH, respecting the current model step.
 * @param {object} ctx DSH scope.
 * @param {object} exec Host tool execution.
 * @param {object} args Stage identity and handoff.
 * @param {object} run Most recent task.
 * @param {object} runtime Verified host slots.
 * @param {object} io Session-bound storage access.
 * @returns {Promise<object>} Actual acknowledgements and current state.
 */
export async function dispatch(ctx,exec,args,run,runtime,io){
  checkRevision(run,args)
  const s=active(run)
  if(s.stage!==args.stage||!run.parallel||s.leadOnly||!runtime.tools?.includes('subagent')||!runtime.available||exec.parent)
    throw Error('当前不能直接派发。请查看 status，按可用的原生工具或由主 Agent 执行')
  const handoff=field(args.context,4000)
  const jobs=s.jobs.filter(j=>j.state==='pending').slice(0,runtime.available)
  if(!jobs.length) throw Error('没有尚未派发的任务')
  const calls=jobs.map(j=>{
    j.state='submitted'
    const prompt=[j.prompt,'本阶段必要输入：'+handoff,'验收要求：'+s.check,'验证等级：'+j.verification,
      j.writes?.length?'宿主允许写入范围（工作区相对目录）：'+j.writes.join('、'):'宿主禁止该专家写入文件',
      j.skills?.length?'按需用原生 skill 加载：'+j.skills.join('、'):'',
      '此委派仅允许只读分析。不要修改文件、对外发送或再委派。返回可复核的证据和未验证项。'].filter(Boolean).join('\n')
    return {type:'tool-call',id:randomUUID(),name:'subagent',arguments:JSON.stringify({name:j.key,description:j.description,prompt})}
  })
  io.save(run)
  let batch
  try {
    batch=await ctx.tools.execute({agent:exec.agent,signal:exec.signal,toolStep:exec.toolStep,calls,maxParallelToolCalls:runtime.available})
  } finally {
    const latest=io.latest()
    if(latest?.id===run.id){
      let changed=false
      for(const j of latest.stages[run.index].jobs){
        const i=jobs.findIndex(job=>job.key===j.key)
        if(i<0||j.state!=='submitted') continue
        changed=true
        const result=batch?.results[i]?.result
        j.state=result?.isError?'failed':'unknown'
      }
      if(changed) io.save(latest)
    }
  }
  for(const message of batch.additionalContexts||[]) exec.deferContext(message)
  if(batch.concluded) exec.concludeTurn()
  return {runId:run.id,revision:io.latest()?.rev,stage:s.stage,state:io.latest()?.state,acknowledgements:batch.results.map(({result},i)=>({
    name:jobs[i].key,accepted:!result.isError,detail:result.content,
  })),instruction:'接单不等于完成。等待 DSH 子任务通知后再调用 status 和 review。状态未知时核对原生子任务，禁止重复启动。'}
}

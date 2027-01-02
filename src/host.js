/** Session-bound coordination and owner-only editing through DSH Web. */
import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import { isAbsolute, relative, resolve as resolvePath } from 'node:path'
import { AgencyStore, workspace } from './store.js'
import { definition, evolutionReport, field, improve, personalMatches, publish } from './personal.js'
import { createRun, dispatch, status, review, transition, checkRevision } from './run.js'
import { route, hint } from './intent.js'
import { capacity } from './runtime.js'
import { query } from './tool.js'

const channel='/agency-teams'
const childOf=agent=>agent.session.header?.origin==='subagent'||agent.session.header?.delegationDepth||agent.options?.subagentDepth
const editable=new Set(['save','restore','remove','settings','adopt','dismiss','feedback','clearScores','import','propose','evolve'])
const privileged=new Set(['start','dispatch','review','propose','evolve','pause','resume','cancel'])
const modes=new WeakMap()
const writeOperations=new Set(['fs/write-intent','fs/edit-intent','fs/delete-intent'])
const sessionRecordType='plugin:dsh-agency-teams/session'
let sessionStoreLoader
const pausedPlan=agent=>{
  const plan=agent.ctx?.get('planMode')?.get(agent)
  if(plan) return plan.active||plan.pending
  const session=agent.session
  const old=modes.get(session)
  if(old&&old.seq===session.seq) return old.active
  let active=old?.active||false
  for(let i=session.seq-1;i>=(old?.seq||0);i--){
    const entry=session.eventAt(i)
    if(entry?.type==='plan/mode'){active=entry.data.active;break}
  }
  modes.set(session,{seq:session.seq,active})
  return active
}

async function appendSessionRecord(session,record){
  if(!session||typeof session.id!=='string') return false
  try {
    sessionStoreLoader ??= import('@deepseek-ai/dsh-session-store')
    const {appendPluginRecord}=await sessionStoreLoader
    appendPluginRecord(session,sessionRecordType,{...record,at:Date.now()})
    return true
  } catch (error) {
    // Standalone unit tests may omit dsh-session-store. The workspace store remains authoritative there.
    return false
  }
}

function sessionBridge(session){
  const records=[]
  if(typeof session?.snapshotEvents==='function') {
    for(const event of session.snapshotEvents()) {
      if(event?.type===sessionRecordType&&event.data&&typeof event.data==='object') records.push(event.data)
    }
  }
  let selected
  let started
  let trial
  let feedback
  let suggested
  for(const record of records) {
    if(record.kind==='selected') selected=record
    if(record.kind==='started') started=record
    if(record.kind==='trial') trial=record
    if(record.kind==='feedback') feedback=record
    if(record.kind==='suggested') suggested=record
  }
  return {records:records.slice(-100),selected:selected||null,started:started||null,trial:trial||null,feedback:feedback||null,suggested:suggested||null}
}

async function nativeSkills(ctx,agent,signal){
  if(!agent) return []
  const scope=agent.ctx||ctx
  const skills=scope.get('skills')
  const wd=scope.get('workingDirectory')
  if(!skills||!wd||!scope.get('tools')?.getRegistration?.('skill',agent)) return []
  const host=wd.host(agent.session)
  const change=scope.get('execHostPolicy')?.canSwitchHosts(agent.session)
  const lookup={cwd:host?.cwd||wd.get(agent.session),host:host?.id,scope:agent,signal}
  const snapshot=await skills.snapshot(lookup)
  let published
  for(let i=agent.session.seq-1;i>=0;i--){
    const event=agent.session.eventAt(i)
    if(event?.type==='user/message'&&event.data.source.kind==='skill-catalog'&&event.data.source.entries){
      published=new Set(event.data.source.entries.map(row=>row.name))
      break
    }
  }
  signal.throwIfAborted()
  return snapshot.skills.filter(s=>s.name!=='dsh-agency-teams'&&(!published||published.has(s.name))&&s.invocation?.modelInvocable&&
    (!host||change!==false||!s.resourceBase||s.resourceBase.kind==='url'||s.resourceBase.host===host.id))
    .map(s=>({name:s.name,description:s.description.slice(0,240)}))
}

function visible(run){
  if(!run) return null
  return {...run,stages:run.stages.map(s=>({...s,jobs:s.jobs.map(({prompt,...job})=>job)}))}
}

function edit(store,space,lib,action,p){
  if(p.libRev!==lib.rev) throw Error('内容已更新，请先刷新')
  if(action==='settings'){
    if(!['manual','smart','active','recommend'].includes(p.policy)||typeof p.learning!=='boolean'||(p.proactive!==undefined&&typeof p.proactive!=='boolean')) throw Error('未知协作设置')
    lib.policy=p.policy
    lib.proactive=p.proactive===undefined?lib.proactive!==false:p.proactive
    lib.learning=p.learning
  }
  if(action==='save'){
    if(p.key&&!lib.drafts.some(d=>d.key===p.key)) throw Error('提案已处理')
    publish(store,space,lib,p.item)
    if(p.key) lib.drafts=lib.drafts.filter(d=>d.key!==p.key)
  }
  if(action==='restore'){
    const old=store.version(space,field(p.id,60),p.version)
    const head=[...lib.roles,...lib.flows].find(r=>r.id===old.id)
    if(!head) throw Error('当前条目不存在')
    publish(store,space,lib,{...old,version:head.version})
  }
  if(action==='remove'){
    const id=field(p.id,60)
    if(lib.flows.some(f=>f.steps.some(s=>s.ids.includes(id)))) throw Error('该专家仍被工作流使用，请先编辑相关流程')
    lib.flows=lib.flows.filter(f=>f.id!==id)
    lib.roles=lib.roles.filter(r=>r.id!==id)
    delete lib.scores[id]
    store.statement('DELETE FROM versions WHERE space=? AND id=?').run(space,id)
  }
  if(action==='adopt'||action==='dismiss'){
    const draft=lib.drafts.find(d=>d.key===p.key)
    if(!draft) throw Error('提案已处理')
    if(action==='adopt') publish(store,space,lib,draft.item)
    else store.dismiss(space,draft.key,draft.item)
    lib.drafts=lib.drafts.filter(d=>d!==draft)
  }
  if(action==='clearScores') {
    lib.scores={}
    store.clearRoleScores(space)
  }
}

function propose(lib,item,reason){
  const normalized=definition(item,lib)
  const fingerprint=JSON.stringify({kind:normalized.kind,name:normalized.name,terms:normalized.terms,steps:normalized.steps})
  const duplicate=lib.drafts.find(draft=>(draft.fingerprint||JSON.stringify({kind:draft.item.kind,name:draft.item.name,terms:draft.item.terms,steps:draft.item.steps}))===fingerprint)
  if(duplicate){
    duplicate.count=(duplicate.count||1)+1
    duplicate.lastSeen=Date.now()
    duplicate.reason=reason
    duplicate.fingerprint=fingerprint
    return duplicate
  }
  if(item.id){
    const old=[...lib.roles,...lib.flows].find(r=>r.id===item.id)
    if(!old||old.version!==item.version||old.kind!==item.kind) throw Error('请基于最新版本提交提案')
    Object.assign(normalized,{id:old.id,version:old.version})
  }
  if(lib.drafts.length>=30) throw Error('请先处理已有的 30 个提案')
  lib.drafts.unshift({key:randomUUID(),item:normalized,reason,count:1,createdAt:Date.now(),lastSeen:Date.now(),fingerprint})
}

function importedDefinition(item,kind,lib){
  if(!item||typeof item!=='object'||item.kind!==kind) throw Error('备份中的专家定义无效')
  return definition({...item,id:undefined,version:undefined},lib)
}

function importWorkspace(store,space,lib,payload){
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||payload.schemaVersion!==1) throw Error('仅支持 dsh-agency-teams v1 JSON 备份')
  const source=payload.library
  if(!source||typeof source!=='object'||Array.isArray(source)) throw Error('备份缺少专家库')
  const roles=Array.isArray(source.roles)?source.roles:[]
  const flows=Array.isArray(source.flows)?source.flows:[]
  const next={...lib,roles:[],flows:[],drafts:[],scores:{},roleScores:{}}
  const ids=new Map()
  for(const item of roles){
    const entry=publish(store,space,next,importedDefinition(item,'role',next))
    if(typeof item.id==='string') ids.set(item.id,entry.id)
  }
  for(const item of flows){
    const normalized={...item,steps:Array.isArray(item.steps)?item.steps.map(step=>({...step,ids:Array.isArray(step.ids)?step.ids.map(id=>ids.get(id)||id):step.ids})):item.steps}
    publish(store,space,next,importedDefinition(normalized,'flow',next))
  }
  if(['manual','smart','active','recommend'].includes(source.policy)) next.policy=source.policy
  if(typeof source.learning==='boolean') next.learning=source.learning
  if(typeof source.proactive==='boolean') next.proactive=source.proactive
  store.clearRoleScores(space)
  store.save(space,next)
  return next
}

function policyText(error){
  if(error?.code||error instanceof TypeError||error instanceof SyntaxError) return '无法读取或保存专家数据，请检查存储、连接和输入'
  return error.message
}

function writeScopeAllows(ctx,session,target,job){
  const root=ctx.get('workingDirectory')?.get?.(session)||session.header?.cwd
  const display=target?.displayPath||target?.path
  if(typeof root!=='string'||typeof display!=='string'||!isAbsolute(root)||!isAbsolute(display)) return false
  const relativePath=relative(resolvePath(root),resolvePath(display)).replaceAll('\\','/')
  if(relativePath.startsWith('../')||relativePath==='..'||isAbsolute(relativePath)) return false
  return (job.writes||[]).some(scope=>relativePath===scope||relativePath.startsWith(scope+'/'))
}

/** Mount the runtime on this Cordis scope and release every outstanding observer.
 * @param {object} ctx Host plugin scope.
 * @param {object} options Optional database location.
 * @returns {object} Agent-facing operation handler and owner endpoint.
 */
export function coordinator(ctx,options={}){
  let database,closed=false
  const active=new AsyncLocalStorage()
  const observed=new Map()
  const childRefs=new Map()
  const listeners=new Set()
  const denied=new WeakMap()
  function notify(space){
    for(const listener of [...listeners]) if(listener.space===space) listener.finish()
  }
  function ioFor(session){
    if(closed) throw Error('专家服务已关闭')
    const sid=session.id
    const space=workspace(ctx,session)
    const store=database??=new AgencyStore(options.file)
    return {sid,space,store,latest:()=>store.latest(space,sid),save:run=>{
      store.run(space,sid,run)
      notify(space)
    }}
  }

  function observe(info,ended){
    const ref=ended?observed.get(info.runId):active.getStore()
    if(!ref||ref.sid!==info.parentSessionId) return
    if(ended) {
      observed.delete(info.runId)
      childRefs.delete(info.id)
    } else childRefs.set(info.id,ref)
    const run=ref.latest()
    if(!run) return
    const job=run.stages[run.index].jobs.find(j=>j.key===ref.key)
    if(!job) return
    if(!ended){
      if(!['pending','submitted'].includes(job.state)) return
      job.state='running'
      job.child=info.id
      job.execution=info.runId
      observed.set(info.runId,ref)
    } else {
      if(job.execution!==info.runId) return
      job.state=info.stopReason==='completed'?'returned':'failed'
      job.outcome=info.stopReason
    }
    ref.save(run)
  }
  ctx.effect(()=>()=>{
    closed=true
    for(const listener of [...listeners]) listener.finish()
    active.disable()
    observed.clear()
    childRefs.clear()
    database?.close()
  })

  ctx.on('tools/execute',(exec,next)=>{
    const key=exec.arguments?.name
    if(!exec.agent||exec.name!=='subagent'||typeof key!=='string'||!key.startsWith('expert-')) return next()
    return active.run({...ioFor(exec.agent.session),key},next)
  })
  ctx.on('subagent/start',info=>observe(info,false))
  ctx.on('subagent/end',info=>observe(info,true))
  for(const event of writeOperations) ctx.on(event,(target,actor,next)=>{
    const child=actor?.agent?.session
    const ref=child&&childRefs.get(child.id)
    if(!ref) return next()
    const run=ref.latest()
    const job=run?.stages[run.index]?.jobs.find(item=>item.child===child.id)
    if(!job) throw Error('无法确认专家写入归属，已拒绝文件修改')
    if(!writeScopeAllows(ctx,child,target,job)) throw Error('该专家的 writeScopes 不允许修改此路径')
    return next()
  })
  ctx.on('agent/pre-step',async({agent,messages},next)=>{
    const decision=await next()
    if(decision.kind!=='enter'||childOf(agent)) return decision
    const text=messages.filter(m=>m.source?.kind==='user').flatMap(m=>m.content.filter(b=>b.type==='text').map(b=>b.text)).join(' ').trim()
    if(!text) return decision
    denied.delete(agent)
    try {
      const io=ioFor(agent.session)
      const lib=io.store.routing(io.space)
      const last=io.latest()
      const choice=route(text,lib,last)
      denied.set(agent,{readOnly:choice.readOnly||choice.intent==='recommend'||pausedPlan(agent),parallel:choice.parallel,
        off:choice.off})
      if((choice.intent==='direct'&&!choice.clarify)||lib.proactive===false||pausedPlan(agent)||text.includes('调用 agency_team 的 start')) return decision
      const scope=agent.ctx?.get('tools')||ctx.tools
      if(!scope.getRegistration?.('agency_team',agent)) return decision
      const message=options.createUserMessage({source:{kind:'agency-routing',form:'instructions'},
        content:[{type:'text',text:hint(choice,last)}]})
      return {...decision,messages:[...decision.messages,message]}
    } catch(error){
      ctx.logger?.warn('专家建议暂不可用：'+policyText(error))
      return decision
    }
  })

  async function execute(args,exec){
    const agent=exec.agent
    const action=args.action
    const common=['teams','recommend','search','role','skills','plan','prepare'].includes(action)
    if(!agent||!agent.session?.id){
      if(common) return query(args,ctx,exec)
      throw Error('需要活动的 DSH 会话')
    }
    if(childOf(agent)){
      if(common) return query(args,ctx,exec)
      throw Error('子任务不能访问或调度主会话工作流')
    }
    const io=ioFor(agent.session)
    const {space,store}=io
    const lib=editable.has(action)||['review','propose'].includes(action)?store.library(space):store.routing(space)
    const run=io.latest()
    const controls=denied.get(agent)
    if(privileged.has(action)&&(pausedPlan(agent)||controls?.off||(controls?.readOnly&&!exec.ui))) throw Error('当前只提供建议，请遵循用户限制及计划模式')
    if(action==='native'){
      const skills=await nativeSkills(ctx,agent,exec.signal)
      const filter=args.query?.toLowerCase()
      const matches=filter?skills.filter(s=>(s.name+s.description).toLowerCase().includes(filter)):skills
      const page=args.page??1
      if(!Number.isSafeInteger(page)||page<1) throw Error('页码从 1 开始')
      return {total:matches.length,page,skills:matches.slice((page-1)*12,page*12)}
    }
    if(action==='export') return store.export(space,agent.session.id)
    if(action==='personal'){
      const entries=[...lib.roles,...lib.flows]
      if(args.id) return {item:entries.find(x=>x.id===args.id)||null}
      const page=args.page??1
      if(!Number.isSafeInteger(page)||page<1) throw Error('页码从 1 开始')
      return {total:entries.length,page,items:entries.slice((page-1)*12,page*12).map(({id,kind,name,terms,version})=>({id,kind,name,terms,version}))}
    }
    if(action==='recommend'){
      if(lib.proactive===false) return {decision:{intent:'direct',off:true,reason:'工作区已关闭主动推荐'},teams:[],members:[]}
      const decision=route(field(args.task,4000),lib,run)
      if(decision.intent==='direct') return {decision,teams:[],members:[]}
      const threshold=lib.policy==='active'?.35:.55
      const relevant=decision.confidence>=threshold
      return {...query(args,ctx,exec),decision,relevance:{score:decision.confidence,threshold,relevant,signals:decision.signals||[]},personal:personalMatches(lib,args.task).slice(0,3).map(m=>m.item)}
    }
    if(action==='evolve'){
      const candidates=evolutionReport(io.store.history(space,agent.session.id),lib)
      const queued=[]
      for(const candidate of candidates.filter(item=>!item.queued)){
        propose(lib,candidate.item,candidate.reason)
        queued.push({name:candidate.item.name,runIds:candidate.runIds,count:candidate.runIds.length,reason:candidate.reason})
      }
      if(queued.length) store.save(space,lib)
      return {due:candidates.length>0,queued,signals:candidates.map(candidate=>({name:candidate.item.name,runIds:candidate.runIds,retries:candidate.retries,negativeVotes:candidate.negativeVotes,queued:candidate.queued,reason:candidate.reason}))}
    }
    if(action==='plan'&&args.team?.startsWith('my-')){
      const item=[...lib.flows,...lib.roles].find(r=>r.id===args.team)
      if(!item) throw Error('未找到此个人流程或专家')
      return {plan:item}
    }
    if(action==='plan'&&(controls?.readOnly||lib.policy==='recommend'||pausedPlan(agent))) return query({...args,advisory:true},ctx,exec)
    if(common) return query(args,ctx,exec)
    const runtime=capacity(ctx,exec)
    if(action==='status') return status(run,runtime)
    if(action==='propose'){
      const item=JSON.parse(field(args.definition,15000))
      propose(lib,item,'会话建议 · 由你确认后启用')
      store.save(space,lib)
      notify(space)
      return {state:'draft',message:'已存为草案，请在专家团队的「进化」中检查并采纳。'}
    }
    if(action==='trial'){
      const native=await nativeSkills(ctx,agent,exec.signal)
      const trial=createRun({...args,parallel:false}, {...lib,policy:'smart'}, null, native)
      trial.trial=true
      trial.reason='试跑 · 未执行外部工具'
      for(const stage of trial.stages){
        for(const job of stage.jobs) job.state='accepted'
        stage.attempts=[{at:Date.now(),verdict:'pass',evidence:'试跑仅验证分工和验收路径，未调用外部工具或写入工作区。'}]
      }
      trial.state='completed'
      return visible(trial)
    }
    if(action==='start'){
      const native=await nativeSkills(ctx,agent,exec.signal)
      const next=createRun({...args,parallel:controls?.parallel===false?false:args.parallel},lib,run,native)
      store.atomic(()=>{
        if(io.latest()?.id!==run?.id||store.routing(space).rev!==lib.rev) throw Error('任务或专家库已变化，请刷新')
        io.save(next)
      })
      return status(next,runtime)
    }
    checkRevision(run,args)
    if(action==='dispatch'){
      if(run?.stages[run.index].jobs.some(j=>j.skills?.length)){
        const available=await nativeSkills(ctx,agent,exec.signal)
        checkRevision(io.latest(),args)
        if(run.stages[run.index].jobs.some(j=>j.skills?.some(n=>!available.some(a=>a.name===n)))) throw Error('原生技能已变化，请核实权限')
      }
      if(lib.policy==='recommend'||controls?.parallel===false) throw Error('本轮用户要求单人执行')
      return dispatch(ctx,exec,args,run,capacity(ctx,exec),io)
    }
    if(action==='review') review(run,args)
    else transition(run,action)
    store.atomic(()=>{
      if(run.state==='completed'&&lib.learning&&run.stages.some(s=>s.retries>0)&&lib.drafts.length<30){
        const candidate=improve(run)
        const valid=candidate.steps.every(s=>s.ids.every(id=>!id.startsWith('my-')||lib.roles.some(r=>r.id===id)))
        if(valid&&candidate.steps.length&&candidate.steps.length<=20){
          propose(lib,candidate,'本次存在返工，建议在对应阶段增加独立复核')
          const stage=run.stages.find(s=>s.attempts.some(a=>a.verdict==='fail'&&a.target))
          const target=stage?.attempts.find(a=>a.verdict==='fail'&&a.target)?.target
          const role=lib.roles.find(r=>r.id===target)
          if(role&&role.version===stage.jobs.find(j=>j.id===target)?.version&&lib.drafts.length<30){
            const check=role.check+'。交付前自检：'+stage.check
            if(check.length<=300&&!role.check.includes(stage.check)) propose(lib,{...role,check},'该角色曾返工，建议把阶段要求加入自检')
          }
          store.save(space,lib)
        }
      }
      io.save(run)
    })
    return status(run,runtime)
  }

  async function rpc(method,p,signal,peer){
    if(peer?.principal?.kind!=='owner') return {ok:false,error:{code:'agency/forbidden',message:'仅限宿主所有者',details:{}}}
    try{
      signal.throwIfAborted()
      const sid=field(p.sessionId,200)
      const agent=ctx.get('agents')?.get(sid)
      const session=agent?.session||ctx.get('sessions')?.get(sid)
      if(!session) throw Error('请先在当前工作区开始会话，再刷新专家库')
      const io=ioFor(session)
      const {store,space}=io
      const current=io.latest()
      const lib=editable.has(method)?store.library(space):store.routing(space)
      if(method==='trial'){
        const value=await execute({action:'trial',task:p.task,team:p.team,members:p.members,mode:p.mode,parallel:p.parallel},{agent,signal,ui:true})
        const linked=await appendSessionRecord(session,{kind:'trial',runId:value?.id||null,team:p.team||null,members:p.members||'',mode:p.mode||'micro',parallel:p.parallel!==false})
        value.sessionLinked=linked
        return {ok:true,value}
      }
      if(method==='recommend'){
        const value=await execute({action:'recommend',task:field(p.task,4000)},{agent,signal,ui:true})
        return {ok:true,value}
      }
      if(method==='recommendation'){
        const kind=field(p.kind,24)
        if(!['suggested','accepted','dismissed','snoozed'].includes(kind)) throw Error('未知推荐行为')
        const members=typeof p.members==='string'?p.members.split(',').map(id=>id.trim()).filter(Boolean).slice(0,8):[]
        const linked=await appendSessionRecord(session,{kind,task:field(p.task,4000),team:field(p.team,120)||null,members,reason:field(p.reason,400)})
        return {ok:true,value:{sessionLinked:linked}}
      }
      if(method==='start'){
        const value=await execute({action:'start',task:p.task,team:p.team,members:p.members,mode:p.mode,parallel:p.parallel},{agent,signal,ui:true})
        if(typeof agent.inject==='function'&&typeof options.createUserMessage==='function') agent.inject(options.createUserMessage({source:{kind:'agency-routing',form:'ui-start'},content:[{type:'text',text:'用户已从专家团队面板启动任务。请用 agency_team status 查看进度，按阶段核实结果并提交 review。'}]}))
        const linked=await appendSessionRecord(session,{kind:'started',runId:value?.id||null,team:p.team||null,members:p.members||'',mode:p.mode||'micro',parallel:p.parallel!==false,task:typeof p.task==='string'?p.task.slice(0,4000):''})
        value.sessionLinked=linked
        return {ok:true,value}
      }
      if(method==='watch'){
        if((current?.rev??0)===p.rev&&current?.id===p.runId&&lib.rev===p.libRev){
          await new Promise(resolve=>{
            const listener={space,finish:()=>{
              clearTimeout(timer)
              signal.removeEventListener('abort',listener.finish)
              listeners.delete(listener)
              resolve()
            }}
            const timer=setTimeout(listener.finish,24000)
            listeners.add(listener)
            signal.addEventListener('abort',listener.finish,{once:true})
          })
        }
        signal.throwIfAborted()
        if(closed) throw Error('服务已关闭')
        const latest=io.latest()
        return {ok:true,value:{changed:lib.rev!==store.routing(space).rev||p.libRev!==lib.rev||p.rev!==(latest?.rev??0)||p.runId!==latest?.id}}
      }
      if(method==='native') return {ok:true,value:await nativeSkills(ctx,agent,signal)}
      if(method==='version') return {ok:true,value:store.version(space,field(p.id,60),p.version)}
      if(method==='snapshot'){
        const value={library:lib,history:store.history(space,sid).map(visible),session:sessionBridge(session)}
        return {ok:true,value}
      }
      if(method==='select'){
        const members=typeof p.members==='string'?p.members.split(',').map(id=>id.trim()).filter(Boolean).slice(0,8):[]
        const linked=await appendSessionRecord(session,{kind:'selected',team:typeof p.team==='string'&&p.team?p.team:null,members,mode:p.mode||'micro',parallel:p.parallel!==false})
        return {ok:true,value:{sessionLinked:linked}}
      }
      if(method==='export') return {ok:true,value:store.export(space,sid)}
      if(method==='import'){
        if(p.libRev!==lib.rev) throw Error('内容已更新，请先刷新')
        store.atomic(()=>importWorkspace(store,space,lib,p.payload))
        notify(space)
        return {ok:true,value:{imported:true,historyKept:true}}
      }
      if(method==='propose'){
        const item=JSON.parse(field(p.definition,15000))
        store.atomic(()=>{
          propose(lib,item,'浏览器名单迁移 · 由你确认后启用')
          store.save(space,lib)
        })
        notify(space)
        return {ok:true,value:{state:'draft'}}
      }
      if(method==='evolve'){
        const candidates=evolutionReport(store.history(space,sid),lib)
        const queued=[]
        store.atomic(()=>{
          for(const candidate of candidates.filter(item=>!item.queued)){
            propose(lib,candidate.item,candidate.reason)
            queued.push({name:candidate.item.name,runIds:candidate.runIds,count:candidate.runIds.length,reason:candidate.reason})
          }
          if(queued.length) store.save(space,lib)
        })
        if(queued.length) notify(space)
        return {ok:true,value:{due:candidates.length>0,queued,signals:candidates.map(candidate=>({name:candidate.item.name,runIds:candidate.runIds,retries:candidate.retries,negativeVotes:candidate.negativeVotes,queued:candidate.queued,reason:candidate.reason}))}}
      }
      if(['pause','resume','cancel','clear'].includes(method)){
        checkRevision(current,p)
        if(method==='clear'){
          if(['running','paused'].includes(current.state)) throw Error('请先结束当前调度')
          store.clear(space,sid)
          notify(space)
        } else {
          transition(current,method)
          io.save(current)
        }
      } else if(editable.has(method)){
        let feedbackRecord
        store.atomic(()=>{
          edit(store,space,lib,method,p)
          if(method==='feedback'){
            checkRevision(current,p)
            if(current.state!=='completed'||![1,-1].includes(p.vote)) throw Error('本次任务暂不可评价')
            const key=current.team
            if(lib.learning) lib.scores[key]=Math.max(-10,Math.min(10,(lib.scores[key]||0)+p.vote-(current.vote||0)))
            if(lib.learning) for(const role of current.stages.flatMap(stage=>stage.jobs.map(job=>job.id))) store.roleVote(space,role,p.vote-(current.vote||0))
            store.vote(space,io.sid,current.id,p.vote)
            current.vote=p.vote
            io.save(current)
            feedbackRecord={kind:'feedback',runId:current.id,vote:p.vote}
          }
          store.save(space,lib)
        })
        if(feedbackRecord) await appendSessionRecord(session,feedbackRecord)
        notify(space)
      } else throw Error('未知专家操作')
      return {ok:true,value:true}
    }catch(error){
      if(signal.aborted) throw error
      return {ok:false,error:{code:'agency/request',message:policyText(error),details:{}}}
    }
  }
  ctx.inject(['connection','webServer'],scope=>{scope.connection.rpc.handle(channel,rpc)})
  return {execute,rpc}
}

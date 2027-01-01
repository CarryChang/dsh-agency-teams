import { byId } from './core.js'
import { workflow, coordination } from './workflow.js'

/** Observe live DSH capabilities. This call does not reserve a slot or start an agent. */
export function capacity(ctx,exec) {
  const single=reason=>({available:0,reason})
  if (!exec?.agent || !ctx) return single('未连接 DSH 会话')
  try {
    const {agent,toolStep}=exec
    const service=ctx.get('subagents')
    if (!service) return single('宿主未启用子 Agent')
    const depth=Math.max(agent.options?.subagentDepth??0,agent.session?.header?.delegationDepth??0)
    if (depth>0 || service.rootOf(agent)!==agent) return single('子 Agent 仅执行自己的任务，禁止递归分派')
    const maxDepth=service.resolveMaxDepth()
    if (maxDepth===0) return single('当前委派深度上限为零')
    const tools=['subagent','subagent_fork','send_message','list_agents'].filter(name=>{
      const definition=exec.parent ? ctx.tools.getRegistration(name,agent) : ctx.tools.get(name,agent)
      return definition && (exec.parent || !toolStep || toolStep.declares(definition))
    })
    if (!tools.includes('subagent') && !tools.includes('subagent_fork')) return single('本轮没有可用的 DSH 委派工具')
    const {running,limit}=service.capacityOf(agent)
    if (![running,limit].every(x=>Number.isSafeInteger(x)&&x>=0)) return single('无法确认并发容量')
    return {tools,depth,maxDepth,running,limit,available:Math.max(0,limit-running),via:exec.parent?'program':'native'}
  } catch { return single('当前会话能力不可用，使用主 Agent 完成') }
}

/** Build native DSH call arguments without model, provider or permission overrides. */
export function prepare({ids,task,team,parallel,mode},runtime,read) {
  const multi=parallel && ids.length>1 && runtime.available>0
  const width=multi ? Math.min(runtime.available,ids.length) : 0
  const preferred=runtime.tools?.includes('subagent')?'subagent':'subagent_fork'
  const tool=multi ? preferred : null
  const guides=new Map(ids.map(id=>[id,read(id).guide]))
  const stages=workflow({ids,task,team,mode,parallel:multi},byId).map(step=>{
    const jobs=step.jobs.map(({id,name,assignment,methods,advice})=>{
      const guide=guides.get(id)
      const terms=(task+' '+assignment).toLowerCase().match(/[a-z0-9]{2,}|[\u4e00-\u9fff]{2}/g) || []
      const score=line=>terms.reduce((n,t)=>n+Number(line.toLowerCase().includes(t)),0)
      const notes=byId.get(id).method ? guide.slice(1,4) : guide.toSorted((a,b)=>score(b)-score(a)).slice(0,3)
      const prompt=[
        '总目标：'+task.trim(),'上游输入：'+step.input,'你的职责：'+name+'。'+assignment,
        '方法参考（按需采用）：'+[...advice,...notes].join(' / '),
        '验收：'+step.check,
        '只完成分配的部分，不再委派。默认只读，仅在明确授予独占写入范围时修改对应文件。遵循原有权限，不对外发布。交回结论、证据和未决项。',
      ].join('\n')
      return {id,assignment,description:name+' · '+step.title,methods,prompt}
    })
    return {...step,jobs}
  })
  return {
    state:'prepared', runtime, tool, maxConcurrent:width, stages,
    ...(runtime.via==='program' ? {binding:'仅通过当前程序实际可用的同名工具绑定委派。不存在时由主 Agent 完成。'} : {}),
    instruction:'主 Agent 亲自完成 leadOnly 阶段，逐项检查 check，未通过就暂停依赖项并交回责任人。'+(multi ? coordination+
      '尚未启动。按阶段依次执行。同一阶段的独立任务在一条消息内调用指定原生工具，用 description 和 prompt 传参，先补充必要输入、上阶段结果与互不重叠的写入范围。只把独立工作交给子 Agent，主 Agent 同时推进其余工作并复核。超容量时分批或由主 Agent 承担。遵循宿主通知，不轮询。收到所需结果再进入下阶段。' :
      '当前由主 Agent 依次执行，不启动子 Agent。'+(parallel && ids.length>1 ? runtime.reason || '当前没有空闲并发槽位。' : '')),
  }
}

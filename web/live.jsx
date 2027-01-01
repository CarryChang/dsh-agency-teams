/** Owner-scoped views subscribe only while the dialog is mounted. */
import React,{useEffect,useState} from 'react'
import { Portrait } from './portrait.jsx'
import { Activity, GitBranch, CheckCircle2, Pause, Play, X } from 'lucide-react'

export function useLibrary(call){
  const [data,set]=useState()
  const [error,report]=useState('')
  const [epoch,reload]=useState(0)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    async function watch(){
      let cache
      while(!signal.aborted){
        if(!cache){
          cache=await call('snapshot',{},signal)
          signal.throwIfAborted()
          set(cache)
          report('')
        }
        const run=cache.history[0]
        const change=await call('watch',{rev:run?.rev||0,runId:run?.id,libRev:cache.library.rev},signal)
        if(change.changed) cache=null
      }
    }
    watch().catch(e=>{if(!signal.aborted) report(e.message)})
    return ()=>controller.abort()
  },[epoch,call])
  const refresh=()=>reload(x=>x+1)
  const current=data?.history[0]
  async function act(method,params={}){
    try {
      report('')
      const value=await call(method,{libRev:data?.library.rev,runId:current?.id,revision:current?.rev,...params})
      if(method!=='version'&&method!=='native') refresh()
      return value
    } catch(e){report(e.message);return null}
  }
  return {...data,error,refresh,act,current}
}

const labels={running:'进行中',paused:'已暂停',cancelled:'已取消',completed:'已验收',blocked:'受阻',pending:'待处理',submitted:'已派发',returned:'已返回',unknown:'需核实',failed:'未成功',retained:'已保留',accepted:'已验收',pass:'通过',fail:'返工'}
export function Timeline({live,clone,demo}){
  const {current,history,act,library}=live
  const [chosen,select]=useState('')
  const run=history?.find(x=>x.id===chosen)||current
  if(!run) return <div className="hero"><div><h2>从一句话开始协作</h2><p>试试在对话中说「请帮我评审这次变更，检查兼容性和回归风险」。</p><p>团队启动后，这里会显示每个阶段的分工、返回状态和验收依据。</p></div></div>
  const owns=current.id===run.id
  const executing=['running','paused'].includes(run.state)
  const accepted=run.state==='completed'?run.stages.length:run.index
  return <>
    <div className="row wrap"><select aria-label="会话任务" value={run.id} onChange={e=>select(e.target.value)}>
      {history.map((r,i)=><option value={r.id} key={r.id}>{i?'':'最近 · '}{r.name} · {new Date(r.created).toLocaleString()}</option>)}
    </select><button onClick={()=>clone(run)}><GitBranch/>另存为流程</button></div>
    <div className="hero progress">
      <div><h2>{run.name}</h2><p>{labels[run.state]} · 已验收 {accepted} / {run.stages.length} 阶段{run.previous?' · 延续上次任务':''}</p></div>
      {demo?<button className="simulate" onClick={()=>act("sample")}>{run.state!=="running"?"重新演示":run.index===2?"模拟通过":run.stages[1].attempts.length?"模拟修复":"模拟返工"}</button>:<Activity size={34}/>}
      <div className="rail">{run.stages.map((s,i)=><span title={s.title} key={s.stage} className={accepted>i?'done':executing&&run.index===i?'focus':''}/>)}</div>
    </div>
    {owns&&executing&&<><div className="row wrap">
      {run.state==='running'?<button onClick={()=>act('pause')}><Pause/>暂停派发</button>:<button onClick={()=>act('resume')}><Play/>恢复派发</button>}
      <button onClick={()=>window.confirm('取消后续阶段？已经开始的子任务需在 DSH 中停止。')&&act('cancel')}><X/>取消后续阶段</button>
    </div><p>已开始的子任务由 DSH 管理。恢复后可在对话中说「继续」。</p></>}
    {run.stages.map((s,i)=><details key={run.id+s.stage+run.index} className="phase" open={i===run.index}>
      <summary><span>{accepted>i?<CheckCircle2 size={18}/>:s.stage}</span>{s.title}<small className="end">{accepted>i?'已通过':run.index===i?labels[run.state]:'等待前序'}</small></summary>
      <p>输入 · {s.input}</p>
      <div className="nodes">{s.jobs.map(j=><div key={j.id} className={'node '+j.state}>
        <div className="row"><Portrait id={j.id} size={32}/><b>{j.name}</b><small className="end">{labels[j.state]}</small></div>
        <small>{j.assignment||j.description}{j.version?' · v'+j.version:''}</small>
        {j.methods?.length>0&&<p>{j.methods.join(' · ')}</p>}
        {!!j.skills?.length&&<small>原生 Skill · {j.skills.join('、')}</small>}
        {j.child&&<small>子会话 · {j.child} {j.outcome}</small>}
      </div>)}</div>
      <p>{s.leadOnly?'主 Agent · ':''}验收 · {s.check}</p>
      {s.attempts.map((a,n)=><article className="record" key={n}><b>{labels[a.verdict]} · {new Date(a.at).toLocaleTimeString()} {s.jobs.find(j=>j.id===a.target)?.name}</b>{a.evidence}</article>)}
    </details>)}
    {!demo&&owns&&run.state==='completed'&&library.learning&&<div className="row wrap heading"><b>这次分工合适吗？</b>{[1,-1].map(vote=><button key={vote} aria-pressed={run.vote===vote} onClick={()=>act('feedback',{vote})}>{vote===1?'合适':'需要改进'}</button>)}</div>}
    {owns&&!executing&&<button onClick={()=>window.confirm('清除该会话的全部本地任务和验收记录？DSH 对话和专家库保留。')&&act('clear')}>清除本会话协作记录</button>}
  </>
}

export function Evolution({live,edit}){
  const {library:lib,act}=live
  const change=patch=>act('settings',{policy:lib.policy,learning:lib.learning,...patch})
  return <>
    <div className="hero"><div><h2>让团队适应你的习惯</h2><p>设置、评价与自建内容仅在当前工作区生效。每一项改进由你决定是否采用。</p></div></div>
    <label className="field">对话协作<select value={lib.policy} onChange={e=>change({policy:e.target.value})}>
      <option value="smart">智能 · 匹配明确任务</option><option value="active">积极 · 也提示弱匹配</option><option value="recommend">只推荐 · 不启动调度</option><option value="manual">手动 · 仅响应明确点名</option>
    </select></label>
    <label className="row heading"><input type="checkbox" checked={lib.learning} onChange={e=>change({learning:e.target.checked})}/>根据评价调整推荐，返工后生成改进草案</label>
    <p>评分只在相近匹配中生效。关闭后保留原评分，停止使用和更新评分。</p>
    <button disabled={!Object.keys(lib.scores).length} onClick={()=>window.confirm('清空本工作区的推荐评分？')&&act('clearScores')}>清空评分</button>
    <div className="row heading"><h2>待确认的提案 · {lib.drafts.length}</h2></div>
    {!lib.drafts.length&&<p>可以在对话中说「把本次流程保存为提案」或「为我设计一位月报审核专家」。</p>}
    {lib.drafts.map(({key,item,reason})=><article className="saved" key={key}><strong>{item.name}</strong><small>{reason}</small>
      <p>触发词 · {item.terms}</p>
      {item.steps?.map((s,i)=><p key={i}>{s.title} · {s.ids.join('、')} · {s.check}</p>)}
      {item.description&&<p>{item.description} · {item.check} · {item.skills.join('、')}</p>}
      <div className="row wrap"><button className="primary" onClick={()=>act('adopt',{key})}>采纳</button><button onClick={()=>edit(item,key)}>编辑后采纳</button><button onClick={()=>act('dismiss',{key})}>忽略</button></div>
    </article>)}
  </>
}

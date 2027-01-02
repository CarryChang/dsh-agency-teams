/** Owner-scoped views subscribe only while the dialog is mounted. */
import React,{useEffect,useRef,useState} from 'react'
import { Portrait } from './portrait.jsx'
import { Activity, GitBranch, CheckCircle2, Pause, Play, X } from 'lucide-react'

function delay(signal,ms){
  return new Promise(resolve=>{
    const timer=setTimeout(resolve,ms)
    signal.addEventListener('abort',()=>{
      clearTimeout(timer)
      resolve()
    },{once:true})
  })
}

export function useLibrary(call,enabled=true){
  const [data,set]=useState()
  const [error,report]=useState('')
  const [epoch,reload]=useState(0)
  const [trial,setTrial]=useState(null)
  const channelRef=useRef(null)
  useEffect(()=>{
    if(!enabled) return undefined
    const controller=new AbortController()
    const {signal}=controller
    const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('dsh-agency-teams-v3'):null
    channelRef.current=channel
    const refreshFromPeer=event=>{if(event.data?.type==='agency-teams-change') refresh()}
    const storageKey='dsh-agency-teams.v3.change'
    const refreshFromStorage=event=>{if(event.key===storageKey) refresh()}
    channel?.addEventListener('message',refreshFromPeer)
    window.addEventListener('storage',refreshFromStorage)
    async function watch(){
      let cache
      let retries=0
      while(!signal.aborted){
        try {
          if(!cache){
            cache=await call('snapshot',{},signal)
            signal.throwIfAborted()
            set(cache)
            setTrial(null)
            report('')
          }
          const run=cache.history[0]
          const change=await call('watch',{rev:run?.rev||0,runId:run?.id,libRev:cache.library.rev},signal)
          retries=0
          if(change.changed) cache=null
        } catch(error){
          if(signal.aborted) return
          cache=null
          if(retries>=3){
            report('连接暂时中断，请刷新重试')
            return
          }
          report('连接中断，正在重连…')
          await delay(signal,[1000,2500,5000][retries])
          retries++
        }
      }
    }
    watch().catch(error=>{if(!signal.aborted) report(error.message)})
    return ()=>{
      controller.abort()
      channel?.removeEventListener('message',refreshFromPeer)
      channel?.close()
      channelRef.current=null
      window.removeEventListener('storage',refreshFromStorage)
    }
  },[epoch,call,enabled])
  const refresh=()=>reload(x=>x+1)
  const current=data?.history[0]
  async function act(method,params={}){
    try {
      report('')
      const value=await call(method,{libRev:data?.library.rev,runId:current?.id,revision:current?.rev,...params})
      if(method==='trial') setTrial(value)
      if(method!=='version'&&method!=='native') refresh()
      if(method!=='watch'&&method!=='version'&&method!=='native') {
        try { channelRef.current?.postMessage({type:'agency-teams-change'}) } catch {}
        try { localStorage.setItem('dsh-agency-teams.v3.change',String(Date.now())) } catch {}
      }
      return value
    } catch(e){
      report(e.message)
      if(/版本已变化|内容已更新|任务已更新/.test(e.message)) refresh()
      return null
    }
  }
  return {...data,error,refresh,act,current,trial}
}

const labels={running:'进行中',paused:'已暂停',cancelled:'已取消',completed:'已验收',blocked:'受阻',pending:'待处理',submitted:'已派发',returned:'已返回',unknown:'需核实',failed:'未成功',retained:'已保留',accepted:'已验收',pass:'通过',fail:'返工'}
export function Timeline({live,clone,demo,insert,t=(key)=>key}){
  const {current,history,act,library,trial}=live
  const [chosen,select]=useState('')
  const run=history?.find(x=>x.id===chosen)||current
  const trialCard=trial&&<div className="hero progress"><div><h2>{t('trialDone')}</h2><p>{t('trialDescription')}</p></div><CheckCircle2 size={34}/></div>
  if(!run) return <>{trialCard}<div className="hero"><div><h2>{t('noConversation')}</h2><p>团队启动后，这里会显示每个阶段的分工、返回状态和验收依据。</p><button className="simulate" onClick={()=>insert?.('请帮我评审这次变更，检查兼容性和回归风险。')}>{t('sample')}</button></div></div></>
  const owns=current.id===run.id
  const executing=['running','paused'].includes(run.state)
  const accepted=run.state==='completed'?run.stages.length:run.index
  return <>{trialCard}
    <div className="row wrap"><select aria-label="会话任务" value={run.id} onChange={e=>select(e.target.value)}>
      {history.map((r,i)=><option value={r.id} key={r.id}>{i?'':'最近 · '}{r.name} · {new Date(r.created).toLocaleString()}</option>)}
    </select><button onClick={()=>clone(run)}><GitBranch/>另存为流程</button></div>
    <div className="hero progress" aria-live="polite">
      <div><h2>{run.name}</h2><p>{labels[run.state]} · 已验收 {accepted} / {run.stages.length} 阶段{run.previous?' · 延续上次任务':''}{run.reason?' · 匹配依据 '+run.reason:''}</p></div>
      {demo?<button className="simulate" onClick={()=>act("sample")}>{run.state!=="running"?"重新演示":run.index===2?"模拟通过":run.stages[1].attempts.length?"模拟修复":"模拟返工"}</button>:<Activity size={34}/>}
      <div className="rail">{run.stages.map((s,i)=><span title={s.title} key={s.stage} className={accepted>i?'done':executing&&run.index===i?'focus':''}/>)}</div>
    </div>
    {owns&&executing&&<><div className="row wrap">
      {run.state==='running'?<button onClick={()=>act('pause')}><Pause/>{t('pause')}</button>:<button onClick={()=>act('resume')}><Play/>{t('resume')}</button>}
      <button onClick={()=>window.confirm('取消后续阶段？已经开始的子任务需在 DSH 中停止。')&&act('cancel')}><X/>{t('cancel')}</button>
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
        {insert&&['unknown','failed'].includes(j.state)&&<button onClick={()=>insert('请让主 Agent 核对专家「'+j.name+'」的任务状态，确认实际产物和未验证项。')}>让主 Agent 核对</button>}
      </div>)}</div>
      <p>{s.leadOnly?'主 Agent · ':''}验收 · {s.check}</p>
      {s.attempts.map((a,n)=><article className="record" key={n}><b>{labels[a.verdict]} · {new Date(a.at).toLocaleTimeString()} {s.jobs.find(j=>j.id===a.target)?.name}</b>{a.evidence}</article>)}
    </details>)}
    {!demo&&owns&&run.state==='completed'&&<div className="row wrap heading"><b>这次分工合适吗？</b>{[1,-1].map(vote=><button key={vote} aria-pressed={run.vote===vote} onClick={()=>act('feedback',{vote})}>{vote===1?'合适':'需要改进'}</button>)}</div>}
    {owns&&!executing&&<button onClick={()=>window.confirm('清除该会话的全部本地任务和验收记录？DSH 对话和专家库保留。')&&act('clear')}>清除本会话协作记录</button>}
  </>
}

export function Evolution({live,edit,t=(key)=>key}){
  const {library:lib,act}=live
  const backupInput=useRef(null)
  const change=patch=>act('settings',{policy:lib.policy,proactive:lib.proactive!==false,learning:lib.learning,...patch})
  async function exportBackup(){
    const backup=await act('export')
    if(!backup) return
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'})
    const url=URL.createObjectURL(blob)
    const link=document.createElement('a')
    link.href=url
    link.download='dsh-agency-teams-backup-v1.json'
    link.click()
    URL.revokeObjectURL(url)
  }
  async function importBackup(event){
    const file=event.target.files?.[0]
    event.target.value=''
    if(!file) return
    try {
      const payload=JSON.parse(await file.text())
      if(!window.confirm('导入后会替换当前工作区的专家和流程，任务历史会保留。继续吗？')) return
      await act('import',{payload})
    } catch(error) {
      window.alert(error.message||'备份文件无法读取')
    }
  }
  async function evolve(){
    await act('evolve')
  }
  return <>
    <div className="hero"><div><h2>让团队适应你的习惯</h2><p>设置、评价与自建内容仅在当前工作区生效。每一项改进由你决定是否采用。</p></div></div>
    <label className="field">对话协作<select value={lib.policy} onChange={e=>change({policy:e.target.value})}>
      <option value="smart">智能 · 匹配明确任务</option><option value="active">积极 · 也提示弱匹配</option><option value="recommend">只推荐 · 不启动调度</option><option value="manual">手动 · 仅响应明确点名</option>
    </select></label>
    <label className="row heading"><input type="checkbox" checked={lib.proactive!==false} onChange={e=>change({proactive:e.target.checked})}/>在当前会话主动显示相关专家建议</label>
    <p>关闭后仍可手动打开专家团队，也不会影响明确点名的专家协作。</p>
    <label className="row heading"><input type="checkbox" checked={lib.learning} onChange={e=>change({learning:e.target.checked})}/>根据评价调整推荐，返工后生成改进草案</label>
    <p>评分只在相近匹配中生效。关闭后保留原评分，停止使用和更新评分。</p>
    <button disabled={!Object.keys(lib.scores).length} onClick={()=>window.confirm('清空本工作区的推荐评分？')&&act('clearScores')}>清空评分</button>
    <button onClick={evolve}>{t('evolve')}</button>
    <div className="row heading"><h2>工作区备份</h2></div>
    <p>导出的 JSON 只包含专家定义、流程和当前会话历史，不包含对话内容或密钥。</p>
    <div className="row wrap"><button onClick={exportBackup}>导出 JSON</button><button onClick={()=>backupInput.current?.click()}>导入 JSON</button><input ref={backupInput} type="file" accept="application/json" hidden onChange={importBackup}/></div>
    <div className="row heading"><h2>待确认的提案 · {lib.drafts.length}</h2></div>
    {!lib.drafts.length&&<p>可以在对话中说「把本次流程保存为提案」或「为我设计一位月报审核专家」。</p>}
    {lib.drafts.map(({key,item,reason,count=1})=><article className="saved" key={key}><strong>{item.name}</strong><small>{reason} · {t('signal')} {count}</small>
      <p>触发词 · {item.terms}</p>
      {item.steps?.map((s,i)=><p key={i}>{s.title} · {s.ids.join('、')} · {s.check}</p>)}
      {item.description&&<p>{item.description} · {item.check} · {item.skills.join('、')}</p>}
      <div className="row wrap"><button className="primary" onClick={()=>act('adopt',{key})}>采纳</button><button onClick={()=>edit(item,key)}>编辑后采纳</button><button onClick={()=>act('dismiss',{key})}>忽略</button></div>
    </article>)}
  </>
}

/** Compose versioned local roles and ordered workflows without granting permissions. */
import React,{useState,useEffect} from 'react'
import { roles } from '../src/core.js'
import { flowDraft, roleDraft } from '../src/personal.js'
import { Plus, X, ChevronUp, ChevronDown } from 'lucide-react'

const step=(task='')=>({title:task?'执行与验收':'',check:task?`完成「${task.slice(0,36)}」，提交产物、验证依据和未决风险。`:'',ids:[]})
const blank=kind=>({kind,name:'',terms:'',...(kind==='role'?{description:'',check:'',skills:[]}:{steps:[step()]})})
export function fromStages(stages,name){
  return {...blank('flow'),name:(name+' · 副本').slice(0,40),steps:stages.filter(s=>s.jobs.length).map(s=>({title:s.title,check:s.check,ids:s.jobs.map(j=>j.id)}))}
}

function Stage({data,index,people,change,drop,move,count}){
  const [text,set]=useState('')
  const options=people.filter(r=>!data.ids.includes(r.id)&&(r.name+r.id).toLowerCase().includes(text.toLowerCase()))
  return <article className="saved">
    <div className="row"><b>阶段 {index+1}</b>
      <button className="end" disabled={!index} aria-label="上移阶段" onClick={()=>move(-1)}><ChevronUp/></button>
      <button disabled={index===count-1} aria-label="下移阶段" onClick={()=>move(1)}><ChevronDown/></button>
      <button disabled={count===1} onClick={drop}>删除阶段</button>
    </div>
    <input aria-label="阶段名称" placeholder="阶段名称" maxLength={60} value={data.title} onChange={e=>change({title:e.target.value})}/>
    <div className="chips">{data.ids.map(id=><button key={id} onClick={()=>change({ids:data.ids.filter(x=>x!==id)})}>{people.find(x=>x.id===id)?.name||id}<X/></button>)}</div>
    <div className="row wrap">
      <input aria-label="筛选阶段专家" value={text} placeholder="筛选专家名称或 ID" onChange={e=>set(e.target.value)}/>
      <select aria-label="添加阶段专家" disabled={data.ids.length>=8} value="" onChange={e=>{change({ids:[...data.ids,e.target.value]});set('')}}>
        <option value="" disabled>选择专家 · {data.ids.length} / 8</option>
        {options.map(r=><option key={r.id} value={r.id}>{r.name} · {r.department||'我的专家'}</option>)}
      </select>
    </div>
    <input aria-label="阶段验收" placeholder="怎样才算通过？" maxLength={300} value={data.check} onChange={e=>change({check:e.target.value})}/>
  </article>
}

export function Studio({live,draft,edit,choose,task='',ids=[],t=(key)=>key}){
  const {act,library:lib}=live
  const [native,set]=useState()
  const [q,filter]=useState('')
  const [saving,lock]=useState(false)
  const item=draft?.item
  const identity=JSON.stringify({key:draft?.key,from:draft?.from,id:item?.id,kind:item?.kind})
  const [base,setBase]=useState(()=>({identity,json:JSON.stringify(item)}))
  useEffect(()=>setBase({identity,json:JSON.stringify(item)}),[identity])
  const people=[...lib.roles,...roles]
  const refresh=()=>act('native').then(set)
  useEffect(()=>{if(item?.kind==='role') refresh()},[item?.kind])
  function patch(change){edit({...item,...change},draft.key)}
  function steps(change){const rows=[...item.steps];change(rows);patch({steps:rows})}
  async function save(){
    lock(true)
    const ok=await act('save',{item,key:draft.key})
    lock(false)
    if(ok) edit()
  }
  if(!item) return <>
    <div className="row wrap heading"><h2>{t('workspaceExperts')||'工作区专家与流程'}</h2><button className="end" onClick={()=>edit(roleDraft(task))}><Plus/>{t('createExpert')||'创建专家'}</button><button className="primary" onClick={()=>edit(flowDraft(task,ids))}><Plus/>{t('createFlow')||'创建流程'}</button></div>
    <p>已根据当前任务生成草稿，打开后可直接确认或少量修改。专家可绑定 DSH 原生 Skill，将多位专家放在同一阶段即可安排并行工作。</p>
    {[...lib.flows,...lib.roles].map(r=><article key={r.id} className="saved">
      <strong>{r.name} · v{r.version}</strong>
      <p>{r.description||r.steps.map(s=>s.title).join(' → ')}</p>
      <small>触发词 · {r.terms} {r.skills?.join(' · ')}</small>
      <div className="row wrap"><button onClick={()=>choose(r)}>用于当前任务</button>
        <button onClick={()=>edit(r)}>编辑</button>
        {r.version>1&&<select value="" aria-label="查看历史版本" onChange={async e=>{
          const prev=await act('version',{id:r.id,version:Number(e.target.value)})
          if(prev) edit({...prev,version:r.version},undefined,prev.version)
        }}><option disabled value="">历史版本</option>{Array.from({length:r.version-1},(_,i)=><option key={i} value={i+1}>v{i+1}</option>)}</select>}
        <button className="end" onClick={()=>window.confirm('移除「'+r.name+'」及其所有历史版本？')&&act('remove',{id:r.id})}>删除</button>
      </div>
    </article>)}
  </>
  const role=item.kind==='role'
  const results=native?.filter(s=>(s.name+s.description).toLowerCase().includes(q.toLowerCase()))
  function abandon(){
    if(JSON.stringify(item)!==base.json&&!window.confirm('放弃当前编辑？未保存的内容会丢失。')) return
    edit()
  }
  return <>
    <div className="row wrap"><h2>{draft.from?'恢复 v'+draft.from:item.id?'编辑':'创建'}{role?'专家':'工作流'}</h2><button className="end" onClick={abandon}>{t('abandon')||'放弃编辑'}</button></div>
    <label className="field">名称<input value={item.name} maxLength={40} onChange={e=>patch({name:e.target.value})}/></label>
    <label className="field">触发词<input value={item.terms} maxLength={160} placeholder="用逗号分隔，留空时按名称匹配" onChange={e=>patch({terms:e.target.value})}/></label>
    {role?<><label className="field">职责<textarea aria-label="职责" maxLength={600} value={item.description} onChange={e=>patch({description:e.target.value})}/></label>
      <label className="field">验收标准<input value={item.check} maxLength={300} onChange={e=>patch({check:e.target.value})}/></label>
      <div className="row heading"><strong>绑定原生 Skill · {item.skills.length} / 8</strong><button className="end" onClick={refresh}>刷新技能</button></div>
      <div className="chips">{item.skills.map(n=><button key={n} onClick={()=>patch({skills:item.skills.filter(x=>x!==n)})}>{n}<X/></button>)}</div>
      <input aria-label="筛选原生技能" placeholder="搜索本会话可调用的 Skill" value={q} onChange={e=>filter(e.target.value)}/>
      {results?.slice(0,8).map(s=><button className="skill" key={s.name} disabled={item.skills.includes(s.name)||item.skills.length>=8} onClick={()=>patch({skills:[...item.skills,s.name],description:item.description||s.description})}><b>＋ {s.name}</b><small>{s.description}</small></button>)}
      {!results?.length&&<p>{native?'暂无匹配项，请检查会话预设与 Skill 权限。':'正在读取可用技能…'}</p>}
    </>:<>
      <p>阶段按顺序验收。同阶段只安排互相独立的任务。</p>
      {item.steps.map((s,i)=><Stage key={i} index={i} count={item.steps.length} data={s} people={people}
        change={data=>steps(rows=>{rows[i]={...s,...data}})} drop={()=>steps(rows=>rows.splice(i,1))}
        move={d=>steps(rows=>rows.splice(i+d,0,...rows.splice(i,1)))}/>)}
      <button className="saved" disabled={item.steps.length>=20} onClick={()=>steps(rows=>rows.push(step(task)))}><Plus/>添加阶段</button>
    </>}
    <div className="commit"><button disabled={saving} className="primary" onClick={save}>{draft.key?'保存并采纳':draft.from?'恢复为新版本':role?'保存专家':'保存流程'}</button></div>
  </>
}

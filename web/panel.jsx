import React, { useRef, useState } from 'react'
import { UsersRound, Search, Star, X, Check, Copy, Plus, ArrowRight, Bookmark, LayoutGrid, ListFilter, WandSparkles, Trash2, ChevronLeft, ChevronRight } from 'lucide-react'
import { roles, byId, departments, teams, search, modes, maxMembers, preferences, plan } from '../src/core.js'
import css from './style.css'
import { groups, suggest } from '../src/directory.js'
import { recommend } from '../src/core.js'
import { Portrait } from './portrait.jsx'
import { schedule } from '../src/workflow.js'

const featured=['product-manager','dsh-debug','design-ui-designer','engineering-frontend-developer','marketing-xiaohongshu-operator','dsh-verification']
const methods=roles.filter(r=>r.method)
function ExpertCard({r,favorite,selected,toggle,star}) {
  return <article>
    <div className="row">
      <Portrait id={r.id}/>
      <div><small>{r.department}{r.method?' · PStack':''}</small><div><strong>{r.name}</strong></div></div>
      <button className="end icon" aria-label={'收藏'+r.name} aria-pressed={favorite} onClick={star}><Star fill={favorite?'currentColor':'none'}/></button>
    </div>
    <p>{r.description}</p>
    <details><summary>职责与来源</summary><p>{r.output || groups.find(g=>g.name===r.department).scope}</p>
      <small>{r.id}<br/>{r.id.startsWith('dsh-')?'DSH 原创角色':'Agency 中文版'} {r.method}</small></details>
    <button className="join" aria-pressed={selected} onClick={()=>toggle(r.id)}>{selected?<Check/>:<Plus/>}{selected?'已加入':'加入团队'}</button>
  </article>
}

const ns = 'dsh-agency-teams'
const storageKey = ns + '.preferences.v1'
const pageSize = 12
function read() {
  try { return preferences(JSON.parse(localStorage.getItem(storageKey))) }
  catch { return preferences() }
}

function Panel({ close, inputActions }) {
  const [prefs,setPrefs] = useState(read)
  const [tab,setTab] = useState('hall')
  const [allGroups,expand] = useState(false)
  const [task,setTask] = useState('')
  const [mode,setMode] = useState('micro')
  const [parallel,setParallel] = useState(true)
  const [ids,setIds] = useState([])
  const [template,setTemplate] = useState(null)
  const [q,setQuery] = useState('')
  const [dept,setDept] = useState('')
  const [stars,onlyStars] = useState(false)
  const [page,setPage] = useState(0)
  const [label,setLabel] = useState('')
  const [message,notify] = useState('')
  const [preview,show] = useState(false)
  const [saving,save] = useState(false)
  const list = useRef(null)
  const output = useRef(null)
  const results = tab==='roles' ? search(q,dept).filter(r => !stars || prefs.favorites.includes(r.id)) : []
  const pages = Math.max(1, Math.ceil(results.length/pageSize))
  const index = Math.min(pages-1,page)
  const ready = task.trim() && ids.length > 0
  const text = ready ? plan({ids,task,mode,parallel,team:template}) : ''
  const recommendation = recommend(task)[0]
  const suggestions = suggest(task).filter(r=>!ids.includes(r.id))
  const card = r => {
    const favorite=prefs.favorites.includes(r.id)
    return <ExpertCard key={r.id} r={r} favorite={favorite} selected={ids.includes(r.id)} toggle={toggle}
      star={()=>persist({...prefs,favorites:favorite ? prefs.favorites.filter(x=>x!==r.id) : [...prefs.favorites,r.id]})}/>
  }
  function filterDepartment(d) {
    setQuery('')
    setDept(d)
    onlyStars(false)
    switchTab('roles')
  }

  function persist(next) {
    setPrefs(next)
    try { localStorage.setItem(storageKey,JSON.stringify(next)) }
    catch { notify('浏览器无法保存偏好，本次选择仅临时生效。') }
  }
  function choose(next,recipe) {
    if(next.length===0) recipe=null
    setIds(next)
    setTemplate(recipe)
    if (recipe && (!task.trim() || task===template?.goal)) setTask(recipe.goal)
    notify('')
    show(false)
    save(false)
  }
  function toggle(id) {
    if (ids.includes(id)) choose(ids.filter(x => x!==id),template)
    else if (ids.length < maxMembers) choose([...ids,id],template)
    else notify('已选 8 位，请先移除一位。')
  }
  function switchTab(next) {
    setTab(next)
    setPage(0)
    list.current?.scrollTo(0,0)
  }
  function storeTeam() {
    const name = label.trim()
    if (!name || !ids.length) return
    if (prefs.saved.some(x => x.name===name)) return notify('这个名称已使用，请换一个名称。')
    notify('已存到「我的团队」。')
    persist({...prefs,saved:[...prefs.saved,{name,ids,recipe:template?.id}]})
    save(false)
    setLabel('')
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text); notify('已复制。粘贴到 DSH 对话中即可使用。') }
    catch { show(true); notify('请在预览框内全选并复制。'); output.current?.select() }
  }
  function insert() {
    try {
      const span = inputActions.captureInsertion()
      if (span.start !== span.end) return notify('输入框有选中文字，请取消选区再插入，或先复制任务。')
      if (inputActions.insertText((span.start ? '\n' : '')+text+'\n',span)) return close()
    } catch { /* A closed or locked editor can reject this edit. */ }
    notify('草稿暂时无法编辑。可复制任务，稍后粘贴。')
  }
  return <div className="dat">
    <style>{css}</style>
    <header><UsersRound size={21}/><h1>专家团队</h1><span>{roles.length} 位专家 · {departments.length} 个部门</span>
      {close ? <button className="end icon" aria-label="关闭专家团队" onClick={close}><X/></button> : <small className="end">离线体验</small>}</header>
    <div className="workspace">
      <section className="browse">
        <nav>{[['hall','专家大厅',LayoutGrid],['roles','专家库',UsersRound],['teams','场景模板',ListFilter],['mine','我的团队',Bookmark]].map(([key,name,Icon]) =>
          <button key={key} aria-pressed={tab===key} onClick={() => switchTab(key)}><Icon/>{name}</button>)}</nav>
        {tab==='roles' && <div className="filters">
          <label className="search"><Search/><input aria-label="搜索专家" type="search" placeholder="搜索专家、技能或英文 ID" value={q} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label>
          <select aria-label="选择部门" value={dept} onChange={e=>{setDept(e.target.value);setPage(0)}}>
            <option value="">全部部门</option>{departments.map(d=><option key={d}>{d}</option>)}</select>
          <button aria-pressed={stars} onClick={()=>{onlyStars(!stars);setPage(0)}}><Star/>收藏</button>
        </div>}
        <div className="scroll" ref={list}>
          {tab==='hall' && <>
            <div className="hero">
              <div><h2>今天需要谁来帮忙？</h2><p>写下目标获取推荐，或按部门挑选专家。</p></div>
              <div className="faces">{featured.slice(0,4).map(id=><Portrait key={id} id={id} size={48}/>)}</div>
              <div className="metrics">{[[roles.length,'位专家'],[groups.length,'个部门'],[teams.length,'套模板'],[methods.length,'项 PStack 方法']].map(([n,l])=><span key={l}><b>{n}</b>{l}</span>)}</div>
            </div>
            <div className="row heading"><h2>按工作范围查找</h2><button className="end" onClick={()=>expand(!allGroups)}>{allGroups?'收起':'全部 '+groups.length+' 个部门'}</button></div>
            <div className="departments">{groups.slice(0,allGroups?groups.length:6).map(g=><button key={g.name} onClick={()=>filterDepartment(g.name)}>
              <span className="row"><strong>{g.name}</strong><b className="end">{g.count}</b></span><small>{g.scope}</small>
            </button>)}</div>
            <div className="row heading"><h2>常用专家</h2><button className="end" onClick={()=>filterDepartment('')}>查看全部<ArrowRight/></button></div>
            <div className="grid">{featured.map(id=>card(byId.get(id)))}</div>
            <div className="row heading"><h2>PStack 工程方法</h2><button className="end" onClick={()=>{filterDepartment('');setQuery('pstack-')}}>查看 {methods.length} 位专家</button></div>
            <p>需求、设计、功能、排错、性能、重构、评审、追踪和验收。选中后按任务读取对应方法。</p>
          </>}
          {tab==='teams' && <><h2>从一个场景开始</h2><p>选择模板将替换成员。任务可编辑，已有文字会保留。</p>
            <div className="grid">{teams.map((team,i)=><button className="recipe" key={team.id} aria-pressed={template===team}
              onClick={()=>choose(team.ids,team)}>
              <span className="row"><b className="number">{String(i+1).padStart(2,'0')}</b><strong>{team.name}</strong>
                {template===team ? <Check className="end"/> : <ArrowRight className="end"/>}</span>
              <span>{team.goal}</span><small>{team.ids.map(id=>byId.get(id).name).join(' · ')}</small>
            </button>)}</div></>}
          {tab==='roles' && <><div className="row"><h2>{results.length} 位专家</h2>
            <button className="end" onClick={()=>{setQuery('');setDept('');onlyStars(false);setPage(0)}}><ListFilter/>重置筛选</button></div>
            {!results.length && <p>没有匹配的专家。可清空筛选或换一个关键词。</p>}
            <div className="grid">{results.slice(index*pageSize,(index+1)*pageSize).map(card)}</div></>}
          {tab==='mine' && <><h2>我的团队</h2><p>在组队区保存常用名单。此浏览器只保留成员、模板和团队名。</p>
            {!prefs.saved.length && <button onClick={()=>switchTab('roles')}><Plus/>去专家库选人</button>}
            {prefs.saved.map(x=><article className="saved" key={x.name}><strong>{x.name}</strong><p>{x.ids.map(id=>byId.get(id).name).join(' · ')}</p>
              <div className="row"><button onClick={()=>choose(x.ids,teams.find(t=>t.id===x.recipe))}>使用团队</button>
              <button className="end" onClick={()=>{if (window.confirm('从此浏览器移除「'+x.name+'」？')) persist({...prefs,saved:prefs.saved.filter(y=>y!==x)})}}><Trash2/>删除</button></div></article>)}</>}
        </div>
        {tab==='roles' && pages>1 && <footer><button aria-label="上一页" disabled={!index} onClick={()=>{setPage(index-1);list.current.scrollTop=0}}><ChevronLeft/></button>
          {index+1} / {pages}<button aria-label="下一页" disabled={index+1===pages} onClick={()=>{setPage(index+1);list.current.scrollTop=0}}><ChevronRight/></button></footer>}
      </section>
      <aside>
        <div className="scroll">
          <div className="row"><h2>组建团队</h2><small>{ids.length} / {maxMembers}</small>
            <button className="end" disabled={!ids.length} onClick={()=>choose([],null)}>清空成员</button></div>
          <label className="field">任务目标<textarea maxLength={4000} rows={3} value={task} placeholder="例如，评审本次代码修改，列出回归风险" onChange={e=>{setTask(e.target.value);notify('')}}/></label>
          {task.trim() && !template && (recommendation || !suggestions.length) && <button onClick={()=>{
            if (recommendation) choose(recommendation.team.ids,recommendation.team)
            else {switchTab('roles');notify('未匹配到模板，请按专长搜索专家。')}
          }}><WandSparkles/>{recommendation ? '换用推荐 · '+recommendation.team.name : '去专家库选人'}</button>}
          {!!suggestions.length && ids.length<maxMembers && !template && <div className="suggestions"><small>推荐成员 · 点击加入</small>
            {suggestions.slice(0,3).map(r=><button key={r.id} onClick={()=>toggle(r.id)}>
              <Portrait id={r.id} size={32}/><span>{r.name}<small>{r.reason}</small></span><Plus className="end"/>
            </button>)}</div>}
          <div className="chips">{ids.map(id=><button key={id} title={template?.assignments[id] || byId.get(id).description} aria-label={'移除'+byId.get(id).name} onClick={()=>toggle(id)}>{byId.get(id).name}<X/></button>)}
            <button onClick={()=>switchTab('roles')}><Plus/>添加专家</button></div>
          {ids.length>0 && !saving && <button onClick={()=>{save(true);notify('')}}><Bookmark/>保存名单</button>}
          {saving && <form className="row" onSubmit={e=>{e.preventDefault();storeTeam()}}><input autoFocus maxLength={40} aria-label="团队名称" placeholder="团队名称" value={label} onChange={e=>setLabel(e.target.value)}/><button disabled={!label.trim()}>保存</button></form>}
          <label className="field">协作流程<select value={mode} onChange={e=>setMode(e.target.value)}>{Object.entries(modes).map(([key,[value]])=><option key={key} value={key}>{value}</option>)}</select></label>
          <p>{modes[mode][1]}</p>
          <label className="row"><input type="checkbox" checked={parallel} onChange={e=>setParallel(e.target.checked)}/>多 Agent 协作</label>
          <p>{parallel?'多人默认并行，按 DSH 实时容量分批。单人或不可委派时由主 Agent 完成。可能增加模型用量。':'由主 Agent 逐项处理，不启动子 Agent。'}</p>
          {ids.length>0 && <div className="stages"><small>执行顺序 · {parallel && ids.length>1?'独立任务并行':'依次处理'}</small>
            {schedule(ids,template,parallel,byId).map((s,i)=><div key={s} className="row"><b>{i+1}</b><span>{s}</span></div>)}</div>}
          <details open={preview} onToggle={e=>show(e.currentTarget.open)}><summary>预览分工与交付要求</summary>
            <textarea readOnly aria-label="任务预览" rows={9} ref={output} value={text || '填写任务并选择专家后可预览。'} onFocus={e=>e.target.select()}/></details>
        </div>
        <div className="actions"><p role="status">{message || (!ready?'请填写任务并至少选择一位专家。':'发送前可以继续编辑。')}</p>
          <div className="row"><button className={inputActions?'':'primary'} disabled={!ready} onClick={copy}><Copy/>复制任务</button>
          {inputActions && <button className="primary" disabled={!ready} onClick={insert}>插入会话草稿<ArrowRight/></button>}</div></div>
      </aside>
    </div>
  </div>
}

function Shortcut({sessionId,inputActions}) {
  const dialog = useRef(null)
  const [opened,set] = useState(false)
  return <><button aria-label="专家团队" title="专家团队" style={{display:'inline-flex',alignItems:'center',gap:5,padding:'5px 8px',color:'inherit',fontSize:12,background:'transparent',border:0,cursor:'pointer',whiteSpace:'nowrap'}} onClick={()=>{set(true);dialog.current.showModal()}}><UsersRound size={16}/>专家团队</button>
    <dialog key={sessionId} ref={dialog} aria-label="专家团队" className="dat-dialog" onClose={()=>set(false)} onKeyDown={e=>e.stopPropagation()}>
      {opened && <Panel key={sessionId} close={()=>dialog.current.close()} inputActions={inputActions}/>}
    </dialog></>
}

export const inject = ['slots','layout','locale']

/** @param {object} ctx DSH Web client registration scope. */
export function apply(ctx) {
  const {slots,layout,locale}=ctx
  const en={title:'Expert teams'}
  ctx.effect(()=>locale.register(ns,{zh:{title:'专家团队'},en,ja:en,fr:en,es:en,de:en,ru:en,pt:en}))
  const t=locale.bind(ns)
  const close=()=>{ if(layout.panelInfo.getSnapshot().activePanelId===ns) layout.selectPanel(null) }
  ctx.effect(()=>close)
  slots.inject('main',()=>slots.register({name:'main',key:ns,locale:ns,inject:()=>({close})},Panel))
  slots.inject('sidebar.panellist',()=>slots.register({name:'sidebar.panellist',id:ns,order:22,locale:ns,label:()=>t('title')},({size})=><UsersRound size={size}/>))
  const slot='conversation.input.left'
  slots.inject(slot,()=>slots.register({name:slot,id:ns,order:36,locale:ns},Shortcut))
}

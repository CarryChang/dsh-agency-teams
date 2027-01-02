import React, { useRef, useState, useCallback, useEffect } from 'react'
import { useLibrary, Timeline, Evolution } from './live.jsx'
import { Studio, fromStages } from './studio.jsx'
import { Activity, Sparkles, UsersRound, Search, Star, X, Check, Copy, Plus, ArrowRight, Bookmark, LayoutGrid, ListFilter, WandSparkles, Trash2, ChevronLeft, ChevronRight } from 'lucide-react'
import { roles, previewOnly, byId, departments, teams, search, modes, maxMembers, preferences, plan } from '../src/core.js'
import css from './style.css'
import { groups, suggest } from '../src/directory.js'
import { recommend } from '../src/core.js'
import { Portrait } from './portrait.jsx'
import { workflow } from '../src/workflow.js'
import { catalog, library } from '../src/catalog.js'
import { methods as practices, applications } from '../src/methods.js'
import { zh, en, fallback } from './locales.js'
import { flowDraft, roleDraft } from '../src/personal.js'

const examples=[
  ['发票核对','核对 PDF 发票，导出可复算的 Excel 明细和异常清单'],
  ['技能评测','评估这个 Skill 的触发率、误触发和交付质量'],
  ['推理优化','用 EvoInfer 做推理优化，先给预检计划，不启动 GPU'],
]
const featured=['product-manager','dsh-debug','design-ui-designer','engineering-frontend-developer','marketing-xiaohongshu-operator','dsh-verification']
const methods=roles.filter(r=>r.method)
function ExpertCard({r,favorite,selected,toggle,star,full}) {
  return <article>
    <div className="row">
      <Portrait id={r.id}/>
      <div><small>{r.department}{r.method?' · PStack':''}</small><div><strong>{r.name}</strong></div></div>
      <button className="end icon" aria-label={'收藏'+r.name} aria-pressed={favorite} onClick={star}><Star fill={favorite?'currentColor':'none'}/></button>
    </div>
    <p>{r.description}</p>
    <details><summary>方法与交付要求</summary>
      {practices.filter(m=>m.ids.includes(r.id)).map(m=><p key={m.title}>{m.title} · {m.check}</p>)}<p>{r.output || groups.find(g=>g.name===r.department).scope}</p>
      <small>{r.id}<br/>{r.id.startsWith('dsh-')?'DSH 原创角色':'Agency 中文版'} {r.method}</small></details>
    <button className="join" disabled={full&&!selected} aria-pressed={selected} onClick={()=>toggle(r.id)}>{selected?<Check/>:<Plus/>}{selected?'已加入':'加入团队'}</button>
  </article>
}

const ns = 'dsh-agency-teams'
const pendingOpenKey = ns + '.pending-open.v1'
const storageKey = ns + '.preferences.v1'
const pageSize = 12
function read() {
  try { return preferences(JSON.parse(localStorage.getItem(storageKey))) }
  catch { return preferences() }
}

export function Panel({ close, inputActions, call, demo=false, live:sharedLive, open=false, initialTask='', initialRecommendation=null, t=(key)=>key }) {
  const localLive=useLibrary(call,!sharedLive)
  const live=sharedLive||localLive
  const [draft,change]=useState(null)
  const [custom,select]=useState(null)
  const edit=(item,key,from)=>{change(item?{item,key,from}:null);if(tab!=='mine')switchTab('mine')}
  const clone=run=>edit(fromStages(run.stages,run.name))
  function selectPersonal(item){
    choose([],null)
    select(item)
    const generated=item.kind==='flow'
      ? [item.name,...(item.steps||[]).map(step=>step.check)].filter(Boolean).join('，')
      : `请由${item.name}完成${item.description||item.name}，并按「${item.check||'提交可复查证据'}」验收。`
    if(!task.trim()) setTask(generated.slice(0,4000))
    notify('已生成任务草稿，可直接确认或少量修改。')
  }
  const [prefs,setPrefs] = useState(read)
  const [tab,setTab] = useState(demo?'live':'hall')
  const [visited,touch]=useState(false)
  React.useEffect(()=>{if(!visited&&live.current&&['running','paused'].includes(live.current.state)) setTab('live')},[live.current?.id,visited])
  const [allGroups,expand] = useState(false)
  const sample=demo?teams.find(t=>t.id==='feature'):null
  const [task,setTask] = useState(sample?'给订单系统增加批量导出功能，补齐权限与空结果测试。':initialTask.trim())
  const [mode,setMode] = useState('micro')
  const [parallel,setParallel] = useState(true)
  const [ids,setIds] = useState(sample?.ids||[])
  const [template,setTemplate] = useState(sample)
  const [q,setQuery] = useState('')
  const [dept,setDept] = useState('')
  const [stars,onlyStars] = useState(false)
  const [page,setPage] = useState(0)
  const [filter,filterBy]=useState('')
  const [external,setExternal]=useState(false)
  const [label,setLabel] = useState('')
  const [message,notify] = useState('')
  const [preview,show] = useState(false)
  const [saving,save] = useState(false)
  const list = useRef(null)
  const output = useRef(null)
  const taskField = useRef(null)
  const hydratedSession = useRef(false)
  const hydratedRecommendation = useRef('')
  useEffect(()=>{
    if(open) {
      if(!task.trim()&&initialTask.trim()) setTask(initialTask.trim().slice(0,4000))
      requestAnimationFrame(()=>taskField.current?.focus())
    }
  },[open,initialTask])
  useEffect(()=>{
    if(hydratedSession.current||!live.session) return
    const selection=live.session.selected
    if(selection) {
      const next=Array.isArray(selection.members)?selection.members.filter(id=>byId.has(id)).slice(0,maxMembers):[]
      if(next.length) setIds(next)
      if(selection.team) setTemplate(teams.find(team=>team.id===selection.team)||null)
      if(Object.hasOwn(modes,selection.mode)) setMode(selection.mode)
      if(typeof selection.parallel==='boolean') setParallel(selection.parallel)
    }
    hydratedSession.current=true
  },[live.session])
  useEffect(()=>{
    if(!initialRecommendation) return
    const key=[initialRecommendation.task,initialRecommendation.team].join('|')
    if(!key||hydratedRecommendation.current===key) return
    hydratedRecommendation.current=key
    const recipe=teams.find(team=>team.id===initialRecommendation.team)||null
    const next=Array.isArray(initialRecommendation.members)
      ? initialRecommendation.members.filter(id=>byId.has(id)).slice(0,maxMembers)
      : recipe?.ids||[]
    setTask(typeof initialRecommendation.task==='string'&&initialRecommendation.task.trim()?initialRecommendation.task.trim().slice(0,4000):initialTask.trim().slice(0,4000))
    setIds(next)
    setTemplate(recipe)
    notify(t('recommendAccepted'))
  },[initialRecommendation,initialTask,t])
  const results = tab==='roles' ? search(q,dept).filter(r => !stars || prefs.favorites.includes(r.id)) : []
  const directory=tab==='skills' ? catalog(filter,external,page+1) : null
  const visibleTeams=teams.filter(t=>[t.name,t.goal,...t.keywords,...t.ids.map(id=>byId.get(id).name)].join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
  const pages = Math.max(1, Math.ceil((directory?.total??results.length)/pageSize))
  const index = Math.min(pages-1,page)
  const ready = task.trim() && (custom || ids.length > 0)
  const advisory=previewOnly(task)||live.library?.policy==='recommend'
  const text = ready && advisory && custom ? ['请用 DSH 专家团队只给方案，不执行、不委派。',task.trim(),'使用 agency_team plan，team='+custom.id].join('\n') : ready && custom ? ['请用 DSH 专家团队完成以下任务。',task.trim(),'调用 agency_team 的 start，team='+custom.id+'、parallel='+parallel+'，按当前工作区「'+custom.name+'」执行，逐阶段 review 并提供验收证据。遵守原任务授权。'].join('\n') : ready ? plan({ids,task,advisory,mode,parallel,team:template}) : ''
  const ranking = recommend(task)
  const recommendation = task===template?.goal ? null : ranking[0]
  const stages=workflow({ids,team:template,mode,task,parallel},byId)
  const suggestions = suggest(task).filter(r=>!ids.includes(r.id))
  const card = r => {
    const favorite=prefs.favorites.includes(r.id)
    return <ExpertCard key={r.id} r={r} full={ids.length>=maxMembers} favorite={favorite} selected={ids.includes(r.id)} toggle={toggle}
      star={()=>persist({...prefs,favorites:favorite ? prefs.favorites.filter(x=>x!==r.id) : [...prefs.favorites,r.id]})}/>
  }
  function guidance() {
    if(!task.trim()) return '填写目标，获取本地推荐。'
    if(custom) return "将使用当前工作区已发布的最新版本。"
    if(ready && live.library && !advisory) return t('directHint')
    if(!ids.length) return '采用推荐团队或手动添加专家。'
    return '可展开阶段查看分工与验收要求。'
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
    select(null)
    setIds(next)
    setTemplate(recipe)
    if (recipe && (!task.trim() || task===template?.goal)) setTask(recipe.goal)
    if(!demo&&live.library) void live.act('select',{team:recipe?.id,members:next.join(','),mode,parallel})
    notify('')
    show(false)
    save(false)
  }
  function toggle(id) {
    if (ids.includes(id)) choose(ids.filter(x => x!==id),template)
    else if (ids.length < maxMembers) {
      if(!task.trim()) {
        const role=byId.get(id)
        if(role) setTask(`请由${role.name}完成${role.description||role.name}，并提交${role.check||role.output||'可复查证据'}。`)
      }
      choose([...ids,id],template)
    }
    else notify('已选 8 位，请先移除一位。')
  }
  function switchTab(next) {
    touch(true)
    setTab(next)
    filterBy('')
    setPage(0)
    list.current?.scrollTo(0,0)
  }
  function storeTeam() {
    const name = label.trim()
    if (!name || !ids.length) return
    if (prefs.saved.some(x => x.name===name)) return notify('这个名称已使用，请换一个名称。')
    notify('已存到「我的团队」。')
    persist({...prefs,saved:[...prefs.saved,{name,ids,recipe:template?.id,mode,parallel}]})
    save(false)
    setLabel('')
  }
  function beginSave() {
    const suggested=(template?.name||recommendation?.team.name||task.trim().slice(0,32)||'我的团队').slice(0,40)
    setLabel(suggested)
    save(true)
    notify('已生成团队名称，可直接保存或少量修改。')
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text); notify('已复制。粘贴到 DSH 对话中即可使用。') }
    catch { show(true); notify('请在预览框内全选并复制。'); output.current?.select() }
  }
  function insertText(value=text) {
    try {
      const span = inputActions.captureInsertion()
      if (span.start !== span.end) return notify('输入框有选中文字，请取消选区再插入，或先复制任务。')
      if (inputActions.insertText((span.start ? '\n' : '')+value+'\n',span)) return close()
    } catch { /* A closed or locked editor can reject this edit. */ }
    notify('草稿暂时无法编辑。可复制任务，稍后粘贴。')
  }
  function insert(){insertText()}
  function chooseRecommendation(next,recipe){
    if(ids.length&&ids.toSorted().join(',')!==next.toSorted().join(',')&&!window.confirm('替换当前已选专家？')) return
    choose(next,recipe)
  }
  async function migrateSavedTeam(saved){
    if(saved.migrated) return
    const definition={kind:'flow',name:saved.name,terms:saved.name,steps:[{title:'执行',ids:saved.ids,check:'完成分工并提交可复查证据'}]}
    if(await live.act('propose',{definition:JSON.stringify(definition)})){
      persist({...prefs,saved:prefs.saved.map(item=>item===saved?{...item,migrated:true}:item)})
      notify('已提交到工作区流程，请在「进化」中采纳。')
    }
  }
  async function startFromPanel(){
    const args={task,mode,parallel}
    if(custom||template) args.team=(custom||template).id
    else args.members=ids.join(',')
    if(await live.act('start',args)) switchTab('live')
  }
  async function trialFromPanel(){
    const args={task,mode,parallel:false}
    if(custom||template) args.team=(custom||template).id
    else args.members=ids.join(',')
    await live.act('trial',args)
    switchTab('live')
  }
  return <div className="dat">
    <style>{css}</style>
    <header><UsersRound size={21}/><h1>专家团队</h1><span>{roles.length} 位专家 · {departments.length} 个部门</span>{live.session&&<small>· {t('sessionLinked')}</small>}
      {close ? <button className="end icon" aria-label="关闭专家团队" onClick={close}><X/></button> : <small className="end">示例数据 · 不调用模型</small>}</header>
    <div className="workspace">
      <section className="browse">
        <nav>{[['hall','大厅',LayoutGrid],['live',live.current?.state==='running'?'协作中':'进度',Activity],['roles','专家库',UsersRound],['skills','技能库',WandSparkles],['teams','场景',ListFilter],['mine','我的团队',Bookmark],['learn','进化'+(live.library?.drafts.length?' · '+live.library.drafts.length:''),Sparkles]].map(([key,name,Icon]) =>
          <button key={key} aria-pressed={tab===key} onClick={() => switchTab(key)}><Icon/>{name}</button>)}</nav>
        {live.error&&<div className="warn row" role="alert">{live.error}<button className="end" onClick={live.refresh}>刷新</button></div>}
        {tab==='roles' && <div className="filters">
          <label className="search"><Search/><input aria-label="搜索专家" type="search" placeholder="搜索专家、技能或英文 ID" value={q} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label>
          <select aria-label="选择部门" value={dept} onChange={e=>{setDept(e.target.value);setPage(0)}}>
            <option value="">全部部门</option>{departments.map(d=><option key={d}>{d}</option>)}</select>
          <button aria-pressed={stars} onClick={()=>{onlyStars(!stars);setPage(0)}}><Star/>收藏</button>
        </div>}
        {(tab==='teams'||tab==='skills') && <div className="filters">
          <label className="search"><Search/><input type="search" aria-label="搜索技能和场景" placeholder={tab==='teams'?'搜索场景、关键词或专家':'搜索技能、专家或应用'} value={filter}
            onChange={e=>{filterBy(e.target.value);setPage(0);list.current.scrollTop=0}}/></label>
          {tab==='skills' && <select aria-label="技能类型" value={external?'external':'local'} onChange={e=>{setExternal(e.target.value==='external');setPage(0);filterBy('');list.current.scrollTop=0}}>
            <option value="local">工作方法 · {library.length}</option><option value="external">应用索引 · {applications.length}</option>
          </select>}
        </div>}
        <div className="scroll" ref={list}>
          {demo&&tab==='live'&&<p>以下为示例进度。可切换「大厅」体验组队，或在「我的团队」试建角色。自建内容刷新即重置。</p>}
          {tab==='live' && <Timeline demo={demo} live={live} clone={clone} insert={insertText} t={t}/>}
          {tab==='learn' && live.library && <Evolution live={live} edit={edit} t={t}/>}
          {tab==='mine' && live.library && <Studio live={live} draft={draft} edit={edit} choose={selectPersonal} task={task} ids={ids.length?ids:(recommendation?.ids||[])} t={t}/>}
          {['learn','mine'].includes(tab)&&!live.library&&!live.error&&<p>正在连接工作区…</p>}
          {directory && <>
            <h2>{directory.total} 项{external?'应用参考':'工作方法'}</h2>
            <p>{external?'这里只列出参考名称。执行前需核实可用工具、连接和授权。':'查看验收要求，点选适合当前任务的专家。'}</p>
            {!directory.total && <button onClick={()=>filterBy('')}>没有匹配结果，清空搜索</button>}
            <div className="grid">{directory.results.map(m=><article key={m.title}>
              <strong>{m.title}</strong>
              {!external && <small>{m.skills.join(' · ')}</small>}
              <p>{m.check}</p>
              {external ? <button className="join" onClick={()=>{
                const t=teams.find(t=>t.id==='automation')
                choose(t.ids,t)
                if(!task.trim()||task===template?.goal) setTask('核对 '+m.title+' 的可用连接，先给出操作预览')
              }}>换用跨应用团队</button> : <div className="owners">{m.ids.map(id=><button key={id} aria-pressed={ids.includes(id)} disabled={ids.length===maxMembers&&!ids.includes(id)} onClick={()=>{
                  if(!task.trim()&&!ids.includes(id)) setTask(m.title+' · '+m.check)
                  toggle(id)
                }}>
                {ids.includes(id)?<Check/>:<Plus/>}{byId.get(id).name}
              </button>)}</div>}
            </article>)}</div>
          </>}
          {tab==='hall' && <>
            <div className="hero">
              <div><h2>今天，想和谁一起完成？</h2><p>直接在会话里说出目标，也可以在这里定制分工。</p></div>
              <div className="faces">{featured.slice(0,4).map(id=><Portrait key={id} id={id} size={48}/>)}</div>
              <div className="metrics">{[[roles.length,'位专家'],[groups.length,'个部门'],[teams.length,'套模板'],[library.length,'项工作方法']].map(([n,l])=><span key={l}><b>{n}</b>{l}</span>)}</div>
            </div>
            <div className="row heading"><h2>按工作范围查找</h2><button className="end" onClick={()=>expand(!allGroups)}>{allGroups?'收起':'全部 '+groups.length+' 个部门'}</button></div>
            <div className="departments">{groups.slice(0,allGroups?groups.length:6).map(g=><button key={g.name} onClick={()=>filterDepartment(g.name)}>
              <span className="row"><strong>{g.name}</strong><b className="end">{g.count}</b></span><small>{g.scope}</small>
            </button>)}</div>
            <div className="row heading"><h2>常用专家</h2><button className="end" onClick={()=>filterDepartment('')}>查看全部<ArrowRight/></button></div>
            <div className="grid">{featured.map(id=>card(byId.get(id)))}</div>
            <div className="row heading"><h2>PStack 工程方法</h2><button className="end" onClick={()=>{filterDepartment('');setQuery('pstack-')}}>查看 {methods.length} 位专家</button></div>
            <p>需求、设计、功能、排错、性能、重构、评审、追踪、验收和并行协作。选中后按任务读取对应方法。</p>
          </>}
          {tab==='teams' && <><h2>从一个场景开始</h2><p>选择模板将替换成员。任务可编辑，已有文字会保留。</p>
            {!visibleTeams.length && <button onClick={()=>filterBy('')}>没有匹配场景，清空搜索</button>}<div className="grid">{visibleTeams.map((team,i)=><button className="recipe" key={team.id} aria-pressed={template===team}
              onClick={()=>choose(team.ids,team)}>
              <span className="row"><b className="number">{String(i+1).padStart(2,'0')}</b><strong>{team.name}</strong>
                {template===team ? <Check className="end"/> : <ArrowRight className="end"/>}</span>
              <span>{team.goal}</span><small>{team.ids.map(id=>byId.get(id).name).join(' · ')}</small>
            </button>)}</div></>}
          {tab==='roles' && <><div className="row"><h2>{results.length} 位专家</h2>
            <button className="end" onClick={()=>{setQuery('');setDept('');onlyStars(false);setPage(0)}}><ListFilter/>重置筛选</button></div>
            {!results.length && <p>没有匹配的专家。可清空筛选或换一个关键词。</p>}
            <div className="grid">{results.slice(index*pageSize,(index+1)*pageSize).map(card)}</div></>}
          {tab==='mine' && !draft && <><h2 className="heading">本机名单</h2><p>在组队区保存常用名单。此浏览器保留名单、模板和协作方式，不保存任务正文。</p>
            {!prefs.saved.length && <button onClick={()=>switchTab('roles')}><Plus/>去专家库选人</button>}
            {prefs.saved.map(x=><article className="saved" key={x.name}><strong>{x.name}{x.migrated?' · 已提交工作区流程':''}</strong><p>{x.ids.map(id=>byId.get(id).name).join(' · ')}</p>
              <div className="row"><button onClick={()=>{choose(x.ids,teams.find(t=>t.id===x.recipe));if(Object.hasOwn(modes,x.mode)) setMode(x.mode);if(typeof x.parallel==='boolean')setParallel(x.parallel)}}>使用团队</button>
              <button disabled={x.migrated} onClick={()=>migrateSavedTeam(x)}>升级为工作区流程</button><button className="end" onClick={()=>{if (window.confirm('从此浏览器移除「'+x.name+'」？')) persist({...prefs,saved:prefs.saved.filter(y=>y!==x)})}}><Trash2/>删除</button></div></article>)}</>}
        </div>
        {(tab==='roles'||directory) && pages>1 && <footer><button aria-label="上一页" disabled={!index} onClick={()=>{setPage(index-1);list.current.scrollTop=0}}><ChevronLeft/></button>
          {index+1} / {pages}<button aria-label="下一页" disabled={index+1===pages} onClick={()=>{setPage(index+1);list.current.scrollTop=0}}><ChevronRight/></button></footer>}
      </section>
      <aside>
        <div className="scroll">
          <div className="row"><h2>组建团队</h2><small>{ids.length} / {maxMembers}</small>
            <button className="end" disabled={!custom&&!ids.length} onClick={()=>choose([],null)}>清空成员</button></div>
          <label className="field">{t('task')}<textarea ref={taskField} aria-label={t('task')} maxLength={4000} rows={3} value={task} placeholder="例如，评审本次代码修改，列出回归风险" onChange={e=>{setTask(e.target.value);notify('')}}/></label>
          {custom&&<article className="saved"><strong>{custom.name} · v{custom.version}</strong><p>{custom.description||custom.steps.map(s=>s.title).join(' → ')}</p><button onClick={()=>select(null)}>改为自由组队</button></article>}
          {!custom&&<>
          {!task.trim() && <div className="examples">{examples.map(([label,value])=>
            <button key={label} onClick={()=>setTask(value)}>{label}</button>)}</div>}
          {task.trim() && recommendation && recommendation.team!==template && <div className="match">
            <small>匹配「{recommendation.matches.join('、')}」 · {recommendation.ids.length} 人</small>
            <strong>{recommendation.team.name}</strong>
            <p>{recommendation.ids.map(id=>byId.get(id).name).join('、')}</p>
            <button className="primary" onClick={()=>chooseRecommendation(recommendation.ids,recommendation.team)}>
              <WandSparkles/>{ids.length?'替换为推荐团队':'采用推荐团队'}
            </button>
            {ranking.length>1 && <details><summary>其他匹配场景</summary>
              {ranking.slice(1,3).map(({team,ids:next})=><button key={team.id} onClick={()=>choose(next,team)}>{team.name} · {next.length} 人</button>)}
            </details>}
          </div>}
          {task.trim()&&!recommendation&&!suggestions.length&&!ids.length && <p>没有直接匹配，可从技能库按交付物挑选专家。</p>}
          {template && <div className="row activeRecipe"><strong>{template.name}</strong><button className="end" onClick={()=>setTemplate(null)}>改为自由组队</button></div>}
          {!!suggestions.length && ids.length<maxMembers && !template && <div className="suggestions"><small>推荐成员 · 点击加入</small>
            {suggestions.slice(0,3).map(r=><button key={r.id} onClick={()=>toggle(r.id)}>
              <Portrait id={r.id} size={32}/><span>{r.name}<small>{r.reason}</small></span><Plus className="end"/>
            </button>)}</div>}
          <div className="chips">{ids.map(id=><button key={id} title={template?.assignments[id] || byId.get(id).description} aria-label={'移除'+byId.get(id).name} onClick={()=>toggle(id)}>{byId.get(id).name}<X/></button>)}
            <button disabled={ids.length>=maxMembers} onClick={()=>switchTab('roles')}><Plus/>{ids.length>=maxMembers?'已满 8 人':'添加专家'}</button></div>
          {ids.length>0 && !saving && <button onClick={beginSave}><Bookmark/>保存名单</button>}
          {saving && <form className="row" onSubmit={e=>{e.preventDefault();storeTeam()}}><input autoFocus maxLength={40} aria-label="团队名称" placeholder="团队名称" value={label} onChange={e=>setLabel(e.target.value)}/><button disabled={!label.trim()}>保存</button></form>}
          <label className="field">协作流程<select value={mode} onChange={e=>setMode(e.target.value)}>{Object.entries(modes).map(([key,[value]])=><option key={key} value={key}>{value}</option>)}</select></label>
          <p>{modes[mode][1]}</p>
          {ids.length>0&&live.library&&<button onClick={()=>clone({name:template?.name||'自选团队',stages})}>按此分工创建流程</button>}
          </>}
          <label className="row"><input type="checkbox" checked={parallel} onChange={e=>setParallel(e.target.checked)}/>{t('parallel')}</label>
          <p>{parallel?'多人默认并行，按 DSH 实时容量分批。单人或不可委派时由主 Agent 完成。可能增加模型用量。':'由主 Agent 逐项处理，不启动子 Agent。'}</p>
          {ids.length>0 && <div className="stages">
            <small>{stages.length} 个阶段 · {parallel && ids.length>1?'独立任务可并行':'依次处理'}</small>
            {stages.map(step=><details key={step.stage+'-'+step.title}>
              <summary><b>{step.stage}</b>{step.title}
                <span>{step.leadOnly?'主 Agent':step.jobs.map(j=>j.name).join(parallel?' + ':'、')}</span>
              </summary>
              <p>输入 · {step.input}</p>
              {step.jobs.map(job=><p key={job.id}>{job.name} · {job.assignment}
                {!!job.methods.length && <small>{job.methods.join(' / ')}</small>}</p>)}
              <p>验收 · {step.check}</p>
            </details>)}
          </div>}
          <details open={preview} onToggle={e=>show(e.currentTarget.open)}><summary>{t('preview')}</summary>
            <textarea readOnly aria-label="任务预览" rows={9} ref={output} value={text || '填写任务并选择专家后可预览。'} onFocus={e=>e.target.select()}/></details>
        </div>
        <div className="actions"><p role="status">{message || guidance()}</p>
          <div className="row">
          {!demo&&live.library&&<button className="primary" disabled={!ready||advisory||['running','paused'].includes(live.current?.state)} onClick={startFromPanel}>{t('start')}<ArrowRight/></button>}
          {!demo&&live.library&&<button disabled={!ready} onClick={trialFromPanel}>{t('trial')}</button>}
          {inputActions && <button disabled={!ready} onClick={insert}>{t('insert')}</button>}
          <button className={!demo&&live.library?'':'primary'} disabled={!ready} onClick={copy}><Copy/>{t('copy')}</button>
          </div></div>
      </aside>
    </div>
  </div>
}

function suggestionMemoryKey(task){
  return task.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim().slice(0,240)
}

function readSuggestionMemory(){
  try {
    const value=JSON.parse(localStorage.getItem('dsh-agency-teams.suggestions.v1')||'{}')
    return value&&typeof value==='object'?value:{}
  } catch { return {} }
}

function writeSuggestionMemory(value){
  try { localStorage.setItem('dsh-agency-teams.suggestions.v1',JSON.stringify(value)) } catch {}
}

function requestPendingOpen(){
  try { sessionStorage.setItem(pendingOpenKey,JSON.stringify({at:Date.now()})) } catch {}
}

function consumePendingOpen(){
  try {
    const value=JSON.parse(sessionStorage.getItem(pendingOpenKey)||'null')
    sessionStorage.removeItem(pendingOpenKey)
    return value&&typeof value.at==='number'&&Date.now()-value.at<10000
  } catch { return false }
}

function HeroHeadline({children,t,uiWorkspace}){
  function openAgency(){
    requestPendingOpen()
    uiWorkspace.startSession(undefined,{clearPreviousDraft:false})
  }
  return <span className="agency-hero-headline">{children}<button type="button" className="agency-hero-entry" onClick={openAgency}><UsersRound size={15}/>{t('title')}</button></span>
}

function Shortcut({sessionId,inputActions,rpc,t,useInput}) {
  const call=useCallback(async(method,p,signal)=>{
    const result=await rpc(method,{...p,sessionId},signal)
    if(!result.ok) throw Error(result.error.message)
    return result.value
  },[sessionId,rpc])
  const live=useLibrary(call)
  const input=useInput()
  const dialog = useRef(null)
  const [opened,set] = useState(false)
  const [suggestion,setSuggestion] = useState(null)
  const [pendingRecommendation,setPendingRecommendation] = useState(null)
  const lastSuggestion=useRef('')
  const openDialog=useCallback(()=>{set(true);if(!dialog.current?.open) dialog.current?.showModal()},[])
  useEffect(()=>{
    const onKeyDown=event=>{
      if(event.altKey&&event.key.toLowerCase()==='e'&&!event.repeat){event.preventDefault();openDialog()}
    }
    window.addEventListener('keydown',onKeyDown)
    return ()=>window.removeEventListener('keydown',onKeyDown)
  },[openDialog])
  useEffect(()=>{
    if(!consumePendingOpen()) return undefined
    set(true)
    requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!dialog.current?.open) dialog.current?.showModal()}))
    return undefined
  },[])
  useEffect(()=>{
    const task=typeof input.draft==='string'?input.draft.trim():''
    setSuggestion(null)
    if(task.length<12||live.current&&['running','paused'].includes(live.current.state)) return undefined
    const controller=new AbortController()
    const timer=setTimeout(async()=>{
      try {
        const key=suggestionMemoryKey(task)
        const memory=readSuggestionMemory()
        if(memory[key]?.until>Date.now()) return
        const result=await rpc('recommend',{sessionId,task},controller.signal)
        if(!result.ok) return
        const decision=result.value?.decision
        const top=result.value?.teams?.[0]
        const relevance=result.value?.relevance
        if(!top||!['work','recommend'].includes(decision?.intent)||decision?.clarify||decision?.off||relevance?.relevant===false) return
        const signature=[sessionId,key,top.id].join('|')
        if(lastSuggestion.current===signature) return
        lastSuggestion.current=signature
        const next={task,team:top.id,members:top.ids||[],name:top.name,goal:top.goal,reason:decision.reason||relevance?.signals?.[0]||top.matches?.join('、')||'',score:relevance?.score||decision.confidence||0}
        setSuggestion(next)
        void rpc('recommendation',{sessionId,kind:'suggested',task,team:next.team,members:next.members.join(','),reason:next.reason},controller.signal)
      } catch(error) { if(!controller.signal.aborted) setSuggestion(null) }
    },650)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[input.draft,live.current?.id,live.current?.state,rpc,sessionId])
  function dismissSuggestion(kind='dismissed'){
    if(!suggestion) return
    const key=suggestionMemoryKey(suggestion.task)
    const until=Date.now()+(kind==='snoozed'?10*60*1000:60*60*1000)
    writeSuggestionMemory({...readSuggestionMemory(),[key]:{until,kind}})
    void rpc('recommendation',{sessionId,kind,task:suggestion.task,team:suggestion.team,members:suggestion.members.join(','),reason:suggestion.reason})
    setSuggestion(null)
  }
  function acceptSuggestion(){
    if(!suggestion) return
    void rpc('recommendation',{sessionId,kind:'accepted',task:suggestion.task,team:suggestion.team,members:suggestion.members.join(','),reason:suggestion.reason})
    setPendingRecommendation(suggestion)
    set(true)
    requestAnimationFrame(()=>{if(!dialog.current?.open) dialog.current?.showModal()})
    setSuggestion(null)
  }
  const active=live.current&&['running','paused'].includes(live.current.state)
  return <div className="agency-entry">{suggestion&&<div className="agency-suggestion" role="status">
    <div><strong><Sparkles size={14}/>{t('recommendTitle')}</strong><span>{suggestion.name} · {suggestion.reason||suggestion.goal}</span></div>
    <div className="agency-suggestion-actions"><button className="primary" onClick={acceptSuggestion}>{t('recommendAccept')}</button><button onClick={()=>dismissSuggestion('snoozed')}>{t('recommendSnooze')}</button><button className="icon" aria-label={t('recommendDismiss')} onClick={()=>dismissSuggestion()}><X/></button></div>
  </div>}
  <button aria-label="专家团队" title="专家团队（Alt+E）" style={{display:'inline-flex',alignItems:'center',gap:5,padding:'5px 8px',color:'inherit',fontSize:12,background:'transparent',border:0,cursor:'pointer',whiteSpace:'nowrap'}} onClick={openDialog}><UsersRound size={16}/>专家团队{active&&<small aria-label="有进行中的协作"> · 协作中</small>}</button>
    <dialog key={sessionId} ref={dialog} aria-label="专家团队" className="dat-dialog" onClose={()=>set(false)} onKeyDown={e=>e.stopPropagation()}>
      <Panel call={call} key={sessionId} close={()=>dialog.current.close()} inputActions={inputActions} live={live} open={opened} initialTask={input.draft} initialRecommendation={pendingRecommendation} t={t}/>
    </dialog></div>
}

export const inject = ['slots','connection','locale','uiWorkspace']

/** @param {object} ctx DSH Web client registration scope. */
export function apply(ctx) {
  const {slots,connection,locale}=ctx
  ctx.effect(()=>locale.register(ns,{zh,en,ja:fallback,fr:fallback,es:fallback,de:fallback,ru:fallback,pt:fallback}))
  const t=locale.bind(ns)
  const rpc=(method,p,signal)=>connection.rpc.call('/agency-teams',method,p,signal)
  const slot='conversation.input.left'
  slots.inject(slot,()=>slots.register({name:slot,id:ns,order:36,locale:ns,inject:()=>({rpc,t})},Shortcut))
  ctx.inject(['uiWorkspace'],scope=>scope.effect(()=>slots.inject('conversation.hero.headline',()=>slots.register({name:'conversation.hero.headline',id:ns,order:36,locale:ns,inject:()=>({t,uiWorkspace:scope.uiWorkspace})},HeroHeadline))))
}

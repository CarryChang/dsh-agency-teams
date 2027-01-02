/** User-owned expert and workflow definitions with explicit revision history. */
import { byId, maxMembers, teams } from './core.js'

/** Check a user, model or transport field.
 * @param {string} value Submitted field.
 * @param {number} limit Length limit.
 * @returns {string} Trimmed non-empty text.
 */
export function field(value,limit=300){
  if(typeof value!=='string'||!value.trim()||value.length>limit||value.includes('\0')) throw Error('请填写必填内容，长度不超过 '+limit+' 字符')
  return value.trim()
}

function shortGoal(value, fallback='当前任务') {
  const text=typeof value==='string' ? value.trim().replace(/\s+/g,' ') : ''
  return (text||fallback).slice(0,36)
}

/** Build an editable specialist draft from the current task.
 * @param {string} task Current task goal.
 * @returns {object} A role definition suitable for the workspace editor.
 */
export function roleDraft(task='') {
  const goal=shortGoal(task)
  return {
    kind:'role',name:(goal+' 专家').slice(0,40),terms:goal,
    description:`围绕「${goal}」整理输入、完成交付并保留可复查证据。发现信息不足时先列出待确认项，不替用户扩大范围。`,
    check:`提交与「${goal}」对应的产物、验证依据、未解决风险和下一步建议。`,skills:[],writes:[],verification:'self',
  }
}

/** Build an editable workflow draft from the current task and selected roles.
 * @param {string} task Current task goal.
 * @param {string[]} ids Selected specialist ids.
 * @returns {object} A flow definition suitable for the workspace editor.
 */
export function flowDraft(task='',ids=[]) {
  const goal=shortGoal(task)
  const owners=ids.length ? [...ids] : ['product-manager']
  return {
    kind:'flow',name:(goal+' 流程').slice(0,40),terms:goal,
    steps:[{title:'执行与验收',check:`完成「${goal}」，提交产物、验证依据和未决风险。`,ids:owners}],
  }
}

function writeScopes(value){
  const scopes=value??[]
  if(!Array.isArray(scopes)||scopes.length>8||!scopes.every(scope=>typeof scope==='string'&&scope.trim()&&
    !scope.includes('\0')&&!scope.startsWith('/')&&!/^[a-zA-Z]:[\\/]/.test(scope)&&
    !scope.split(/[\\/]+/).includes('..'))) throw Error('写入范围必须是最多 8 个工作区内相对目录')
  return [...new Set(scopes.map(scope=>scope.trim().replaceAll('\\','/').replace(/^\.\//,'')))].filter(Boolean)
}

/** Validate a custom specialist or list of serial stages. Each stage may run several roles.
 * @param {object} input User draft.
 * @param {object} lib Active workspace library.
 * @returns {object} A normalized definition without caller-provided privileges.
 */
export function definition(input,lib) {
  const name=field(input.name,40)
  const terms=field(input.terms||name,160)
  if(input.kind==='role'){
    const description=field(input.description,600)
    const check=field(input.check)
    const skills=input.skills??[]
    if(!Array.isArray(skills)||skills.length>8||!skills.every(s=>typeof s==='string'&&/^[a-zA-Z0-9_.-]{1,128}$/.test(s)&&s!=='dsh-agency-teams')) throw Error('请绑定最多 8 项有效的原生技能')
    return {kind:'role',name,terms,description,check,skills:[...new Set(skills)],writes:writeScopes(input.writes),verification:['self','peer','lead'].includes(input.verification)?input.verification:'self'}
  }
  if(input.kind!=='flow'||!Array.isArray(input.steps)||!input.steps.length||input.steps.length>20) throw Error('工作流需要 1 至 20 个阶段')
  const steps=input.steps.map(step=>{
    const ids=step.ids
    if(!Array.isArray(ids)||!ids.length||ids.length>maxMembers||new Set(ids).size!==ids.length||
      ids.some(id=>!byId.has(id)&&!lib.roles.some(r=>r.id===id))) throw Error('每阶段需指定 1 至 8 位不同的有效专家')
    return {title:field(step.title,60),check:field(step.check),ids}
  })
  return {kind:'flow',name,terms,steps}
}

/** Publish a definition or restore a version as a new head. Only owner RPC may call this.
 * @param {object} store Local database.
 * @param {string} space Workspace key.
 * @param {object} lib Current library.
 * @param {object} value Validated on entry.
 * @returns {object} Published revision.
 */
export function publish(store,space,lib,value){
  const data=definition(value,lib)
  const list=data.kind==='role'?lib.roles:lib.flows
  const previous=list.find(r=>r.id===value.id)
  if(value.id&&(!previous||previous.version!==value.version)) throw Error('版本已变化，请重新打开该条目')
  if(list.some(r=>r.name===data.name&&r!==previous)) throw Error('同名条目已存在，请换一个名称')
  const entry={...data,id:previous?.id||'my-'+crypto.randomUUID(),version:(previous?.version||0)+1}
  if(previous) list.splice(list.indexOf(previous),1,entry)
  else list.push(entry)
  store.archive(space,entry)
  return entry
}

const triggerCache=new WeakMap()
function triggers(item){
  let values=triggerCache.get(item)
  if(!values){
    values=[...new Set([item.name,...item.terms.split(/[,，、\n]+/)].map(t=>t.trim().normalize('NFKC').toLowerCase()).filter(t=>t.length>1))]
    triggerCache.set(item,values)
  }
  return values
}

/** Match explicit personal trigger phrases and use confirmed feedback to resolve comparable choices.
 * @param {object} lib Workspace data.
 * @param {string} task User request.
 * @returns {object[]} Matching personal definitions in preference order.
 */
export function personalMatches(lib,task){
  const text=task.normalize('NFKC').toLowerCase()
  const matches=[]
  for(const item of [...lib.flows,...lib.roles]){
    const hits=triggers(item).filter(t=>text.includes(t))
    if(!hits.length) continue
    const feedback=lib.learning ? lib.scores[item.id]||0 : 0
    matches.push({item,hits,score:Math.max(...hits.map(s=>s.length))+Math.tanh(feedback)})
  }
  return matches.sort((a,b)=>b.score-a.score)
}

/** Expand a saved definition to the same execution format as bundled scenarios.
 * @param {object} item Saved workflow or specialist.
 * @param {object} lib Active definitions.
 * @returns {object[]} Stages pinned to this run.
 */
export function customStages(item,lib){
  const rows=item.steps||[{title:item.name,check:item.check,ids:[item.id]}]
  return rows.map((step,i)=>({
    stage:i+1,title:step.title,check:step.check,input:rows[i-1]?.check||'用户提供的材料',leadOnly:false,
    jobs:step.ids.map(id=>{
      const r=lib.roles.find(role=>role.id===id)||byId.get(id)
      if(!r) throw Error('工作流引用的角色已移除，请先编辑工作流')
      const methods=r.skills||[]
      return {id,name:r.name,assignment:r.description,version:r.version,methods,skills:methods,writes:r.writes||[],verification:r.verification||'self',description:r.name+' · '+step.title,
        prompt:[r.description,r.check||r.output,step.check].filter(Boolean).join('。')}
    }),
  }))
}

/** Build a reversible workflow candidate from observed handoffs and failed acceptance checks.
 * @param {object} run Current or completed execution.
 * @returns {object} Editable workflow draft.
 */
export function improve(run){
  const steps=run.stages.filter(s=>s.jobs.length).map(s=>({
    title:s.title.slice(0,60),ids:s.jobs.map(j=>j.id),check:s.check.slice(0,300),
  }))
  const failed=run.stages.filter(s=>s.retries>0&&s.jobs.length)
  for(const stage of failed.reverse()){
    const index=steps.findIndex(s=>s.title===stage.title)
    const hint={title:('复核 · '+stage.title).slice(0,60),ids:['dsh-verification'],check:stage.check.slice(0,300)}
    if(index>=0&&steps.length<20) steps.splice(index+1,0,hint)
  }
  const terms=teams.find(t=>t.id===run.team)?.keywords.slice(0,4).join('，')||run.name
  return {kind:'flow',name:(run.name+' · 改进版').slice(0,40),terms,steps}
}

function proposalFingerprint(item){
  return JSON.stringify({kind:item.kind,name:item.name,terms:item.terms,steps:item.steps})
}

/** Build repeated failure signals without changing the workspace catalog.
 * @param {object[]} history Recent session runs.
 * @param {object} lib Workspace library used for existing proposal deduplication.
 * @returns {object} Candidate proposals and the runs that support them.
 */
export function evolutionReport(history,lib){
  const groups=new Map()
  for(const run of history){
    if(run.state!=='completed'||(!run.vote||run.vote>0)&&!run.stages.some(stage=>stage.retries>0)) continue
    const item=improve(run)
    const fingerprint=proposalFingerprint(item)
    const current=groups.get(fingerprint)||{item,runIds:[],retries:0,negativeVotes:0}
    current.runIds.push(run.id)
    current.retries+=run.stages.reduce((sum,stage)=>sum+stage.retries,0)
    if(run.vote<0) current.negativeVotes++
    groups.set(fingerprint,current)
  }
  const existing=new Set(lib.drafts.map(d=>d.fingerprint||proposalFingerprint(d.item)))
  const existingNames=new Set(lib.drafts.map(d=>d.item?.name))
  return [...groups.values()].filter(candidate=>candidate.retries>0||candidate.negativeVotes>0).map(candidate=>({
    ...candidate,
    fingerprint:proposalFingerprint(candidate.item),
    queued:existing.has(candidate.fingerprint)||existingNames.has(candidate.item.name),
    reason:`重复验收信号：${candidate.runIds.length} 次运行，返工 ${candidate.retries} 次，负面评价 ${candidate.negativeVotes} 次`,
  }))
}

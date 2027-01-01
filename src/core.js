import roles from './roles.json' with { type: 'json' }
import { teams } from './teams.js'
import { workflow, coordination } from './workflow.js'
import { methods, includesTerm } from './methods.js'

export { roles, teams }
export const byId = new Map(roles.map(role => [role.id, role]))
export const departments = [...new Set(roles.map(role => role.department))]
export const modes = {
  micro: ['快速协作', '定位问题 → 直接交付 → 核验结果'],
  sprint: ['迭代交付', '约定范围和验收条件 → 设计与实现 → 回归验证 → 交付与遗留项'],
  full: ['完整项目', '需求发现 → 策略与架构 → 基础搭建 → 实现迭代 → 质量验证 → 上线准备 → 运营复盘'],
}
/** Respect planning-only requests in both chat and the generated composer brief. */
export function previewOnly(task){
  return /仅.{0,4}(?:计划|方案|推荐|分析)|只.{0,4}(?:推荐|方案|计划|评估|预检)|不要执行|先别执行|先规划|先给.{0,5}计划|先评估|plan only|recommend only/i.test(task)
}
export const maxMembers = 8
const normalize = value => value.normalize('NFKC').toLowerCase().trim()
const aliases = new Map([['chief-executive-officer','ceo'],['chief-technology-officer','cto'],['chief-financial-officer','cfo'],['product-manager','pm prd'],['engineering-frontend-developer','react vue 前端'],['engineering-backend-architect','后端 api'],['testing-test-automation-engineer','qa 测试']])

for(const [id,words] of Object.entries({
  'dsh-slides':'ppt pptx 幻灯片','dsh-excel':'excel xlsx','dsh-pdf':'pdf ocr','dsh-word':'word docx',
  'specialized-mcp-builder':'mcp','dsh-inference':'推理 evoinfer','dsh-kernel':'gpu cuda kernel','dsh-skill':'skill',
})) aliases.set(id,words)
aliases.set('testing-test-automation-engineer','qa 测试 playwright tdd')
const skillTerms=new Map(roles.map(({id})=>[id,methods.filter(m=>m.ids.includes(id))
  .flatMap(m=>[m.title,...m.skills,...m.terms]).join(' ').toLowerCase()]))

/** Rank exact names first, then match every token across the card. */
export function search(query = '', department = '') {
  const terms = normalize(query).split(/\s+/).filter(Boolean)
  const rows = []
  for (const role of roles) {
    if (department && role.department !== department) continue
    const title = normalize(role.name)
    const tags = [title, role.id, role.method || '', skillTerms.get(role.id), aliases.get(role.id) || ''].join(' ')
    const summary = normalize(role.department + ' ' + role.description)
    const scores = terms.map(term => {
      if (title === term || role.id === term) return 10
      if (aliases.get(role.id)?.split(' ').includes(term) || role.method===term) return 9
      if (tags.includes(term)) return 5
      if (summary.includes(term)) return 2
      return 0
    })
    if (!scores.includes(0)) rows.push({ role, score: scores.reduce((a,b) => a+b,0) })
  }
  return rows.sort((a,b) => b.score-a.score).map(row => row.role)
}

function roster(team,text) {
  const ids=new Set(team.ids)
  if(team.id==='document') {
    if(!/word|docx|修订|批注/.test(text)) ids.delete('dsh-word')
    if(!/pdf|扫描件|ocr/.test(text)) ids.delete('dsh-pdf')
    if(text.includes('合同')) ids.add('legal-contract-reviewer')
  }
  if(['slides','sheet','document'].includes(team.id)) {
    for(const [pattern,id] of [[/pdf|扫描件/,'dsh-pdf'],[/发票|票据/,'finance-invoice-manager'],[/excel|xlsx|电子表格/,'dsh-excel'],[/ppt|幻灯片/,'dsh-slides'],[/word|docx/,'dsh-word']]){
      if(pattern.test(text) && ids.size<maxMembers) ids.add(id)
    }
  }
  return [...ids]
}

/** A local match never sends the task to a model or silently picks a default. */
export function recommend(task) {
  const text = normalize(task)
  return teams.map(team => {
    const matches = team.keywords.filter(word => {
      if (word==='设计' && /接口设计|设计接口|架构设计|重试.*设计|设计.*重试|设计方案|状态机/.test(text)) return false
      return includesTerm(text,word.replaceAll('_',' '))
    })
    if(text===normalize(team.name)||text===normalize(team.goal)) return {team,matches:[team.name],score:1000,ids:team.ids}
    let score=matches.reduce((n,word)=>n+word.length**2,0)
    if(score && team.steps) score+=30
    if(score && team.id==='inference' && /evoinfer|端到端/.test(text)) score+=100
    if(score && team.id==='inference-qa' && /测速|验收|验证推理/.test(text)) score+=32
    if(score && team.id==='automation') score+=40
    if(score && team.id==='tickets' && /拆|工单/.test(text)) score+=25
    if(score && team.id==='sheet' && /excel|xlsx|电子表格/.test(text)) score+=15
    if(score && team.id==='slides' && /汇报|做成|制作|路演/.test(text)) score+=50
    return { team, matches, score, ids:roster(team,text) }
  }).filter(row => row.score).sort((a,b) => b.score-a.score)
}

export function validRoster(ids) {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= maxMembers &&
    new Set(ids).size === ids.length && ids.every(id => byId.has(id))
}

/** Build one reviewable plan. A plan never dispatches a tool on its own. */
export function plan({ ids, task, mode = 'micro', team, parallel = true, advisory = false }) {
  if (!validRoster(ids)) throw Error('请选择 1 至 8 位不同的专家。可通过 search 查询准确 ID。')
  if (!Object.hasOwn(modes,mode)) throw Error('模式可选 micro、sprint 或 full。')
  if (typeof task !== 'string' || !task.trim()) throw Error('请填写任务目标和期望交付物。')
  if (task.length > 4000) throw Error('任务最多 4000 字符，请将详细材料附到会话。')
  const stages=workflow({ids,task,mode,team,parallel},byId)
  const roster = ids.map((id,i) => {
    const r = byId.get(id)
    return (i+1)+'. '+r.name+' ('+id+') · '+(team?.assignments[id] || r.description)
  })
  if(advisory||previewOnly(task)) return [
    '请用 DSH 专家团队只提供建议，不执行、不委派。',task.trim(),...roster,
    ...stages.map(s=>s.stage+'. '+s.title+' · '+s.check),'只用 agency_team 的 plan，说明依赖、风险与验收方法。',
  ].join('\n')
  const multi = parallel && ids.length > 1
  return [
    '请用 DSH 专家团队完成以下任务。',task.trim(),'',
    '协作方式 · '+modes[mode].join(' / '),...roster,'',
    '按阶段交接：',...stages.map(s=>{
      const owners=s.leadOnly?'主 Agent':s.jobs.map(j=>j.name+(j.methods.length?'（'+j.methods.join('、')+'）':'')).join(multi?' + ':'、')
      return s.stage+'. '+s.title+' · '+owners+' → '+s.check
    }),
    ...(multi?[coordination]:[]),
    '调用 agency_team 的 start，传入上述 task、members（按顺序用逗号拼接 ID）、mode='+mode+(team?'、team='+team.id:'')+'、parallel='+multi+'。按 status 处理，逐阶段 review 提交证据。',
    multi ? '默认多 Agent。按实际容量使用 DSH 原生 subagent 或 subagent_fork 并行分派独立工作。主 Agent 负责协调、同步推进和复核，避免并发写同一文件。等必要结果到齐再汇总。不可委派时说明情况并由主 Agent 完成。' :
      '由当前 Agent 按所选角色逐项完成，不启动子 Agent，不声称有独立复核。',
    '检查未通过时暂停依赖项。每阶段按交付物、证据、未决风险和接收人交接。核验失败时只返工相关项，最多重试 3 次，仍未通过就报告阻碍与选项。',
    '遵循原任务授权。对外发送、发布或其他有副作用的操作须有明确授权。安全相关工作只限防护、维护和治理。',
    '最后给出一份合并成果、验证依据和待确认事项。标明分歧及取舍，不虚构数据、执行记录或测试结果。',
  ].join('\n')
}

/** Validate persisted browser preferences before reusing any roster. */
export function preferences(value) {
  const favorites = Array.isArray(value?.favorites) ? [...new Set(value.favorites.filter(id => byId.has(id)))] : []
  const saved = Array.isArray(value?.saved) ? value.saved.filter(x => typeof x?.name === 'string' && x.name.trim() && x.name.length <= 40 && validRoster(x.ids)) : []
  return { favorites, saved }
}

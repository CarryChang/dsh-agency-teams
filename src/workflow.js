import { practices } from './methods.js'
import parallelTips from './parallel.json' with { type: 'json' }

/** Stages are barriers. A selected subset keeps only the stages it needs. */
const barriers={
  debug:[ [0], [1], [2] ],
  mvp:[ [0,1], [2], [3] ],
  feature:[ [0], [1,2], [3] ],
  review:[ [0,1,2] ],
  launch:[ [0,3], [1,2], [4] ],
  design:[ [0], [1], [2] ],
  incident:[ [0,1], [2] ],
  media:[ [0], [1,2,3] ],
  data:[ [0], [1,2] ],
  research:[ [0], [1], [2] ],
  strategy:[ [0,1,2] ],
  mini:[ [0], [1], [2] ],
  iot:[ [0], [1,2], [3] ],
}


// Assign additions by purpose without moving dependencies of the original recipe.
const start=new Set(['product-manager','dsh-research','dsh-context','agents-orchestrator','dsh-inference','dsh-workload','dsh-pdf','engineering-data-engineer','design-ux-researcher','dsh-trace'])
function phase(id) {
  if(start.has(id)) return 0
  if(id.startsWith('testing-') || ['dsh-verification','dsh-eval','dsh-artifact','specialized-model-qa','design-ui-finish-gate-reviewer'].includes(id)) return 2
  return 1
}

function baseSteps(ids,team,byId) {
  const steps=[]
  const add=(title,check,row)=>{
    const people=row.filter(id=>ids.includes(id))
    if(people.length) steps.push({title,check,jobs:Object.fromEntries(people.map(id=>[id,team.assignments[id]]))})
  }
  if(team?.steps) {
    for(const step of team.steps) {
      const jobs=Object.fromEntries(Object.entries(step.jobs).filter(([id])=>ids.includes(id)))
      if(Object.keys(jobs).length) steps.push({...step,jobs})
    }
  } else if(team) {
    const rows=barriers[team.id]
    rows.forEach((row,i)=>{
      const group=row.map(index=>team.ids[index])
      const last=i===rows.length-1
      let title='实施与交接'
      if(i===0) title='范围与依据'
      if(last) title=team.name
      add(title,last ? team.goal : group.filter(id=>ids.includes(id)).map(id=>team.assignments[id]).join('；'),group)
    })
  }
  const extras=ids.filter(id=>!team?.ids.includes(id))
  const custom=(title,check,people)=>{
    const jobs={}
    for(const id of people) {
      const role=byId?.get(id)
      jobs[id]=role?.output || role?.description || id
    }
    return {title,check,jobs}
  }
  const before=extras.filter(id=>phase(id)===0)
  if(before.length) steps.unshift(custom('准备输入','确认来源、范围及交付标准',before))
  const invoices=extras.filter(id=>id==='finance-invoice-manager')
  if(invoices.length) steps.splice(before.length?1:0,0,custom('核对票据','票号、原页、金额与重复记录可追溯',invoices))
  const work=extras.filter(id=>phase(id)===1 && !invoices.includes(id))
  if(work.length) {
    const index=steps.findIndex(step=>Object.keys(step.jobs).every(id=>phase(id)===2))
    steps.splice(index<0?steps.length:index,0,custom('专项交付','核对各项产物与上游依据',work))
  }
  const after=extras.filter(id=>phase(id)===2)
  if(after.length) steps.push(custom('补充复核','按原始要求列出通过、失败与未验证项',after))
  return steps
}

/** Unique membership in first-use order, even for repeated measurements.
 * @param {string[]} ids Selected specialists.
 * @param {object} team Optional recipe.
 * @returns {string[][]} First participation groups.
 */
export function waves(ids,team) {
  const seen=new Set()
  return baseSteps(ids,team).map(s=>Object.keys(s.jobs).filter(id=>{
    if(seen.has(id)) return false
    seen.add(id)
    return true
  })).filter(row=>row.length)
}

/** Shared plan for the preview, task brief and native dispatch preparation.
 * @param {object} request Selected roles, goal, mode and delegation preference.
 * @param {Map} byId Specialist directory.
 * @returns {object[]} Ordered steps with prerequisites and acceptance checks.
 */
export function workflow({ids,team,mode='micro',task='',parallel=true},byId) {
  const steps=baseSteps(ids,team,byId)
  const lead=(title,check)=>({title,check,jobs:{},leadOnly:true})
  if(mode!=='micro'){
    steps.unshift(lead('明确验收','记录本轮范围、非目标与可验证的成功和失败样例'))
    steps.push(lead('交付复核','逐项对照验收样例，附产物、证据和未通过项'))
  }
  if(mode==='full'){
    steps.splice(1,0,lead('设计与资源','核对依赖、替代方案、可用工具、写入范围及停止条件'))
    steps.push(lead('风险与复盘','记录剩余风险、回退条件和跟进人，实际发布须另有授权'))
  }
  return steps.map(({title,check,jobs,leadOnly=false},i)=>({
    stage:i+1,title,check,leadOnly,
    input:i ? steps[i-1].check : '用户目标、限制与已提供材料',
    jobs:Object.entries(jobs).map(([id,assignment])=>{
      const role=byId.get(id)
      const selected=practices(id,[task,title,assignment].join(' ')).slice(0,2)
      const methods=selected.map(m=>m.title)
      if(role.method) methods.unshift(role.method)
      const advice=selected.map(m=>m.check)
      if(parallel && ids.length>1 && parallelTips[id]) advice.push(parallelTips[id])
      return {id,name:role.name,assignment,methods,advice}
    }),
  }))
}

/** PStack handoff rules for the lead when dispatch is possible. */
export const coordination='按交付物分工，先解决影响分工的疑点。每项任务和生成物只设一个写入者，共享文件由主 Agent 整合。启动回执仅代表接单，失败先核实进度，避免重复执行。'

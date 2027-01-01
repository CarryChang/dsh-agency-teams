/** Standalone sample. No DSH credentials, host RPC, network requests or model calls. */
import React from 'react'
import {createRoot} from 'react-dom/client'
import {Panel} from './panel.jsx'
import {teams,byId} from '../src/core.js'
import {workflow} from '../src/workflow.js'
import {publish} from '../src/personal.js'

const team=teams.find(t=>t.id==='feature')
const stages=workflow({team,ids:team.ids,task:'订单批量导出'},byId)
const library={roles:[],flows:[],policy:'smart',learning:true,rev:0,drafts:[],scores:{}}
const versions=new Map()
const store={archive(_,item){versions.set(item.id+'/'+item.version,item)}}
const history=[{id:'sample',state:'running',index:1,name:'订单批量导出',created:Date.UTC(2026,9,20,6,12),stages:stages.map((s,i)=>({
  ...s,jobs:s.jobs.map((j,k)=>({...j,description:j.assignment,state:i===0?'accepted':i===1?k?'running':'returned':'pending'})),
  attempts:i===0?[{verdict:'pass',at:Date.UTC(2026,9,20,6,18),evidence:'已确认导出范围、权限和空结果样例。'}]:[],
}))}]
const initial=structuredClone(history[0])
async function call(method,p,signal){
  if(method==='snapshot') return structuredClone({library,history})
  if(method==='watch') return new Promise(resolve=>signal.addEventListener('abort',()=>resolve({changed:false}),{once:true}))
  if(method==='native') return [{name:'sample-report',description:'演示技能 · 核对订单导出列与汇总金额'}]
  if(method==='version') return versions.get(p.id+'/'+p.version)
  if(method==='settings') Object.assign(library,{policy:p.policy,learning:p.learning})
  if(method==='save') publish(store,'demo',library,p.item)
  if(method==='remove'){
    if(library.flows.some(f=>f.steps.some(s=>s.ids.includes(p.id)))) throw Error('请先移除工作流对该角色的引用')
    for(const key of ['roles','flows']) library[key]=library[key].filter(r=>r.id!==p.id)
  }
  if(['pause','resume','cancel'].includes(method))history[0].state=({pause:'paused',resume:'running',cancel:'cancelled'})[method]
  if(method==='sample'){
    const run=history[0],s=run.stages[run.index]
    if(run.state!=='running') history[0]=structuredClone(initial)
    else if(run.index===1&&!s.attempts.length){
      s.attempts.push({verdict:'fail',at:Date.now(),target:s.jobs[1].id,evidence:'空结果没有提示。保留后端接口，仅退回前端处理。'})
      s.jobs[0].state='retained'
    }else{
      s.jobs.forEach(j=>j.state='accepted')
      s.attempts.push({verdict:'pass',at:Date.now(),evidence:'示例验收 · 导出字段、权限与空结果检查通过。'})
      if(run.index===1)run.stages[++run.index].jobs[0].state='running'
      else run.state='completed'
    }
  }
  if(method==='clear')history.length=0
  return true
}
createRoot(document.getElementById('root')).render(<Panel demo call={call}/>)

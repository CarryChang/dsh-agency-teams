import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { byId, roles, teams, search } from '../src/core.js'
import { groups,suggest } from '../src/directory.js'
import { waves } from '../src/workflow.js'
import { query } from '../src/tool.js'

function host({depth=0,recorded=0,maxDepth=1,running=1,limit=3,allowed=['subagent','subagent_fork'],root=true}={}) {
  const agent={session:{header:{delegationDepth:recorded}},options:{subagentDepth:depth}}
  const ctx={get:()=>({capacityOf:()=>({running,limit}),rootOf:()=>root?agent:{},resolveMaxDepth:()=>maxDepth}),
    tools:{get:(name,caller)=>caller===agent?{name}:null,getRegistration:(name,caller)=>caller===agent?{name}:null}}
  return [ctx,{agent,toolStep:{declares:entry=>allowed.includes(entry.name)}}]
}
const prep=(options={},args={})=>query({action:'prepare',task:'评审变更',team:'review',...args},...host(options))

test('all roles are searchable, department counts match and guides stay off the Web client',()=>{
  assert.equal(groups.length,23)
  assert.equal(groups.reduce((n,g)=>n+g.count,0),roles.length)
  assert.ok(groups.every(g=>g.count && g.scope))
  assert.equal(readdirSync('src/guides').length,roles.length)
  assert.equal(search('pstack-').length,10)
  const client=readFileSync('lib/client.js','utf8')
  assert.ok(!client.includes('固定最短触发步骤') && !client.includes('src/guides/'))
  for(const r of roles) {
    assert.match(r.id,/^[a-z][a-z0-9-]*$/)
    assert.ok(!Object.hasOwn(r,'guide'))
  }
})
test('ten PStack examples select the intended first expert',()=>{
  for(const [task,skill] of Object.entries({
    '多 Agent 并行分工':'parallel','把导入要稳写成验收条件':'brief','断线重试怎么设计才不会重复写入':'design',
    '给现有订单系统加批量导出':'feature','重试后订单偶发重复扣减，帮我修复':'debug',
    '找出报表变慢的原因并量化改进':'perf','简化旧接口，保留现有行为':'refactor',
    '审查这个补丁会不会影响旧客户端':'review','只解释这条配置为什么没生效':'trace',
    '怎么证明发布包真的能装':'verify',
  })) assert.equal(byId.get(suggest(task)[0]?.id)?.method,'pstack-'+skill,task)
  assert.deepEqual(suggest('早上好'),[])
  assert.equal(query({action:'recommend',task:'给订单系统增加批量导出功能，补回归测试'}).teams[0].id,'feature')
  assert.deepEqual(query({action:'recommend',task:'断线重试怎么设计才不会重复写入'}).teams,[])
})
test('every selected role is scheduled once, including edited recipes',()=>{
  for(const t of teams) {
    for(const ids of [t.ids,[...t.ids.slice(1),'chief-of-staff']]) {
      const steps=waves(ids,t)
      assert.ok(steps.every(s=>s.length))
      assert.deepEqual(steps.flat().sort(),[...ids].sort())
    }
  }
  assert.deepEqual(prep({}, {team:'feature'}).stages.map(s=>s.jobs.length),[1,2,1])
})
test('prepare respects live capacity and returns native arguments without dispatch',()=>{
  const result=prep()
  assert.equal(result.state,'prepared')
  assert.equal(result.tool,'subagent')
  assert.equal(result.maxConcurrent,2)
  assert.equal(result.stages[0].jobs.length,3)
  assert.ok(result.stages[0].jobs.every(j=>j.prompt.includes('评审变更') && j.description))
  assert.equal(prep({allowed:['subagent_fork']}).tool,'subagent_fork')
  assert.equal(prep({running:0,limit:1}).maxConcurrent,1)
})
test('depth, availability, opt-out, full and overcommitted hosts safely use the lead',()=>{
  for(const options of [{maxDepth:0},{root:false},{recorded:1},{depth:1},{running:3},{running:5},{allowed:[]}]) {
    assert.equal(prep(options).maxConcurrent,0)
    assert.equal(prep(options).tool,null)
  }
  assert.equal(prep({},{parallel:false}).tool,null)
  assert.equal(prep({},{members:'dsh-trace'}).tool,null)
  assert.equal(query({action:'prepare',team:'debug',task:'test'}).tool,null)
})
test('a malformed request cannot load arbitrary content',()=>{
  assert.throws(()=>query({action:'prepare',members:'constructor',task:'test'}))
  assert.throws(()=>query({action:'prepare',members:'dsh-trace,../package',task:'test'}))
  assert.throws(()=>query({action:'prepare',members:'dsh-trace',mode:'wrong',task:'test'}))
})
test('native root checks declarations while program hosts use scoped bindings',()=>{
  const [ctx,exec]=host({allowed:[]})
  const args={action:'prepare',task:'test',team:'feature'}
  assert.equal(query(args,ctx,exec).tool,null)
  const ptc=query(args,ctx,{...exec,parent:{}})
  assert.equal(ptc.runtime.via,'program')
  assert.match(ptc.binding,/绑定/)
  ctx.tools.getRegistration=()=>undefined
  assert.equal(query(args,ctx,{...exec,parent:{}}).tool,null)
})

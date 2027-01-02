import test from 'node:test'
import assert from 'node:assert/strict'
import { roles,byId,teams,departments,search,plan,recommend,preferences,validRoster } from '../src/core.js'
import { query } from '../src/tool.js'
import { flowDraft, roleDraft } from '../src/personal.js'

test('the source inventory is complete with distinct, usable role cards',()=>{
  assert.equal(roles.length,357)
  assert.equal(byId.size,357)
  assert.equal(departments.length,23)
  for(const role of roles) {
    assert.ok((role.path==='guides/'+role.id+'.json' || role.path.endsWith('/'+role.id+'.md') || role.path==='skills/'+role.method+'/SKILL.md') && query({action:'role',id:role.id}).guide.length>=2,role.id)
    assert.equal(query({action:'role',id:role.id}).name,role.name)
    assert.equal(search(role.id)[0].id,role.id)
  }
})
test('every recipe produces a reviewable plan with scoped assignments',()=>{
  assert.equal(new Set(teams.map(t=>t.id)).size,31)
  for(const team of teams) {
    assert.ok(validRoster(team.ids))
    const result=query({action:'plan',team:team.id,task:team.goal,mode:'full',parallel:true})
    for(const id of team.ids) assert.ok(result.plan.includes(team.assignments[id]))
    assert.match(result.plan,/subagent/)
    assert.match(result.plan,/运营复盘/)
  }
})
test('search supports Chinese terms, aliases, exact departments and pagination',()=>{
  assert.equal(search('ＰＭ')[0].id,'product-manager')
  assert.equal(search('前端 React','工程部')[0].id,'engineering-frontend-developer')
  assert.equal(search('前端','法务部').length,0)
  assert.equal(query({action:'search',page:30}).results.length,9)
  assert.equal(query({action:'search',query:'nevermatchesanything'}).total,0)
  assert.throws(()=>query({action:'search',page:0}))
  assert.throws(()=>query({action:'search',department:'未知'}))
})
test('recommendations are deterministic and report no match',()=>{
  assert.equal(recommend('请给微信小程序开发一个功能')[0].team.id,'mini')
  assert.equal(query({action:'recommend',task:'写公众号和小红书推文'}).teams[0].id,'media')
  assert.equal(recommend('DSH 插件发布')[0].team.id,'launch')
  assert.deepEqual(recommend('surprise'),[])
  assert.deepEqual(recommend('dsh 状态查询'),[])
})
test('teams default to multi-agent, one role and explicit opt-out stay local',()=>{
  const result=query({action:'plan',team:'mvp',members:'product-manager',parallel:true,task:'测试'})
  assert.match(result.plan,/不启动子 Agent/)
  assert.doesNotMatch(result.plan,/原型师/)
  assert.match(plan({ids:teams[1].ids,task:'test'}),/默认多 Agent/)
  assert.match(plan({ids:teams[1].ids,task:'test',parallel:false}),/不启动子 Agent/)
})
test('invalid actions, roster, template, mode and input are rejected',()=>{
  for (const ids of [[],['../x'],['toString'],['product-manager','product-manager'],roles.slice(0,9).map(r=>r.id)]) {
    assert.throws(()=>plan({ids,task:'test'}))
  }
  for (const args of [{action:'plan',team:'missing',task:'x'},{action:'role',id:'../../outside'},{action:'execute'},
    ...[{mode:'constructor'}, {task:' '}, {task:'x'.repeat(4001)}].map(o=>({action:'plan',task:'x',team:'mvp',...o}))]) {
    assert.throws(()=>query(args))
  }
})
test('stored preferences discard corrupt records and removed ids',()=>{
  assert.deepEqual(preferences(null),{saved:[],favorites:[]})
  const data={favorites:['bad','product-manager','product-manager'],saved:[{},null,{name:'a',ids:['bad']},{name:'b',ids:teams[0].ids}]}
  assert.deepEqual(preferences(data),{favorites:['product-manager'],saved:[data.saved[3]]})
})

test('workspace editors start with generated drafts from the current task',()=>{
  const role=roleDraft('核对 PDF 发票并导出异常清单')
  assert.equal(role.kind,'role')
  assert.match(role.name,/核对 PDF 发票/)
  assert.match(role.description,/核对 PDF 发票/)
  assert.match(role.check,/可复查证据|产物/)
  const flow=flowDraft('评审代码兼容性',['dsh-verification'])
  assert.equal(flow.kind,'flow')
  assert.equal(flow.steps[0].ids[0],'dsh-verification')
  assert.match(flow.steps[0].check,/评审代码兼容性/)
  assert.deepEqual(flowDraft('新流程').steps[0].ids,['product-manager'])
})

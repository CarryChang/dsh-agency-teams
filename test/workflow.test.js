/** Exercise the same directory and handoffs used by the composer. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { byId, search, teams, validRoster, recommend, preferences } from '../src/core.js'
import { library } from '../src/catalog.js'
import { workflow } from '../src/workflow.js'
import { query } from '../src/tool.js'
import { suggest } from '../src/directory.js'

test('recommendations prioritize the requested task and retain all output formats',()=>{
  for(const [task,id] of Object.entries({
    '把这份 PRD 拆成带依赖和验收条件的工单':'tickets',
    '开发一个 MCP 服务器并验证工具调用':'mcp',
    '评估这个 skill 的触发率和误触发':'skill',
    '用 Playwright 做浏览器回归测试':'browser',
    '把 Jira 工单同步到 Slack，先给预览，不发送':'automation',
    'SGLang 推理加速和 GPU kernel 调优':'inference',
    '验证推理插件性能，做 ABBA 测速':'inference-qa',
    'GPU Kernel 专项调优':'kernel',
    '用 EvoInfer 做推理优化，先给预检计划，不启动 GPU':'inference',
    '做一份 PPT':'slides',
    '对比两份 Word 合同并标注修订':'document',
    '多 Agent 分工协作':'agents',
  })) assert.equal(recommend(task)[0].team.id,id,task)
  assert.deepEqual(recommend('skillful powerpointless'),[])
  const task='核对 PDF 发票，导出可复算的 Excel 明细和异常清单'
  const choice=query({action:'recommend',task}).teams[0]
  assert.equal(choice.id,'sheet')
  const expected=['dsh-pdf','finance-invoice-manager','engineering-data-engineer','dsh-excel','dsh-artifact']
  assert.deepEqual(choice.ids.toSorted(),expected.toSorted())
  const job=query({action:'prepare',task,team:choice.id})
  assert.deepEqual(job.stages.flatMap(s=>s.jobs.map(j=>j.id)),expected)
  const brief=query({action:'plan',team:choice.id,members:'dsh-excel',task})
  assert.doesNotMatch(brief.plan,/dsh-pdf/)
  const report=recommend('把调研结论做成董事会汇报PPT，附可复算的Excel预算表')[0]
  assert.ok(report.ids.includes('dsh-excel')&&report.ids.includes('dsh-slides'))
})

test('catalog points to usable specialists and separates application references',()=>{
  for(const m of library) assert.ok(validRoster(m.ids),m.title)
  assert.equal(new Set(library.flatMap(m=>m.skills)).size,125)
  assert.equal(query({action:'skills',query:'pstack-'}).total,10)
  const apps=query({action:'skills',external:true,page:70})
  assert.equal(apps.total,832)
  assert.equal(apps.results.length,4)
  assert.ok(apps.results.every(r=>r.check.includes('授权')))
  assert.throws(()=>query({action:'skills',external:true,page:71}))
  assert.throws(()=>query({action:'skills',page:0}))
  for(const [term,id] of Object.entries({PM:'product-manager',MCP:'specialized-mcp-builder',PPT:'dsh-slides',Excel:'dsh-excel',Playwright:'testing-test-automation-engineer','pstack-parallel':'agents-orchestrator'})){
    assert.equal(search(term)[0].id,id,term)
  }
  assert.equal(suggest('pstack-parallel')[0].id,'agents-orchestrator')
  assert.ok(query({action:'role',id:'agents-orchestrator'}).guide.join('').includes('生成物'))
})

test('all modes keep stage order, job owners and verification consistent across preview and dispatch',()=>{
  for(const team of teams){
    assert.equal(recommend(team.goal)[0].team.id,team.id)
    const counts=[]
    for(const mode of ['micro','sprint','full']){
      const request={task:team.goal,mode,team:team.id,parallel:false}
      const {plan}=query({...request,action:'plan'})
      const {stages}=query({...request,action:'prepare'})
      const preview=workflow({...request,team,ids:team.ids},byId)
      assert.deepEqual(stages.map(s=>s.title),preview.map(s=>s.title))
      counts.push(stages.length)
      assert.deepEqual(new Set(stages.flatMap(s=>s.jobs.map(j=>j.id))),new Set(team.ids))
      for(const [index,s] of stages.entries()){
        assert.ok(plan.includes(s.title)&&plan.includes(s.check),team.id)
        if(index) assert.equal(s.input,stages[index-1].check)
        assert.equal(s.leadOnly,s.jobs.length===0)
        for(const job of s.jobs) assert.ok(job.prompt.includes(s.check)&&job.prompt.includes(s.input))
      }
    }
    assert.deepEqual(counts,[counts[0],counts[0]+2,counts[0]+4])
  }
})

test('inference has distinct baseline and acceptance jobs and no fictitious execution',()=>{
  const bundle=query({action:'prepare',team:'inference',task:'EvoInfer 推理优化'})
  assert.equal(bundle.state,'prepared')
  assert.equal(bundle.tool,null)
  assert.deepEqual(bundle.stages.map(s=>s.title),['环境与范围','原生基线','冻结负载','算子调优','整层融合','插件集成','分段测速','端到端验收'])
  assert.match(bundle.stages[2].check,/负对照/)
  assert.match(bundle.stages[7].jobs[0].prompt,/ABBA/)
})

test('free selection and appended reviewers follow input and implementation',()=>{
  const task='检查 Excel 公式重算'
  const {stages}=query({action:'prepare',members:'dsh-artifact,dsh-excel,product-manager',task})
  assert.deepEqual(stages.map(s=>s.jobs[0].id),['product-manager','dsh-excel','dsh-artifact'])
  assert.match(stages[1].jobs[0].prompt,/公式引用/)
  const ids=[...teams.find(t=>t.id==='feature').ids,'testing-accessibility-auditor']
  const request={action:'prepare',members:ids.join(),team:'feature',task}
  assert.equal(query(request).stages.at(-1).jobs[0].id,'testing-accessibility-auditor')
  const saved=[{name:'旧团队',ids},{name:'更新',ids,mode:'full',parallel:false}]
  assert.deepEqual(preferences({saved}).saved,saved)
})

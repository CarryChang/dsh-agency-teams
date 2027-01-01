/** Recorded chat and native lifecycle cases. No model key required. */
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {coordinator} from '../src/host.js'
import {AgencyStore} from '../src/store.js'
import {route} from '../src/intent.js'
import {createRun,review} from '../src/run.js'
import {teams,plan} from '../src/core.js'
import {readFileSync} from 'node:fs'

function rig(t){
  const hooks={},children=[],calls=[]
  const signal=new AbortController().signal
  const session={id:'a',header:{cwd:'project-a'}}
  const agent={session}
  const ctx={
    inject(){},on:(k,f)=>{hooks[k]=f},effect:f=>t.after(f()),
    get:k=>ctx[k],agents:{get:id=>id===session.id?agent:undefined},
    sessions:{get:id=>id==='b'?{...session,id}:undefined},
    workingDirectory:{host:()=>null,get:s=>s.header.cwd},
    skills:{snapshot:async()=>({skills:['report','hidden','dsh-agency-teams'].map(name=>({name,description:name,invocation:{modelInvocable:true}}))})},
    subagents:{rootOf:()=>agent,resolveMaxDepth:()=>2,capacityOf:()=>({running:0,limit:2})},
    tools:{
      getRegistration:()=>true,get:name=>name==='subagent',
      execute:async input=>({results:await Promise.all(input.calls.map(async c=>{
        const args=JSON.parse(c.arguments)
        calls.push(args)
        const info={id:'child'+calls.length,parentSessionId:session.id,runId:c.id}
        return hooks['tools/execute']({agent,name:c.name,arguments:args},async()=>{
          await Promise.resolve()
          children.push(info)
          hooks['subagent/start'](info)
          return {result:{content:[],isError:false}}
        })
      }))}),
    },
  }
  agent.ctx=ctx
  const service=coordinator(ctx,{file:':memory:',createUserMessage:x=>x})
  const run=(action,args={})=>service.execute({...args,action},{agent,signal})
  const rpc=async(method='snapshot',args={},kind='owner')=>{
    const reply=await service.rpc(method,{sessionId:'a',...args},signal,{principal:{kind}})
    if(!reply.ok)throw Error(reply.error.message)
    return reply.value
  }
  const chat=async text=>{
    const messages=[{source:{kind:'user'},content:[{type:'text',text}]}]
    const decision=await hooks['agent/pre-step']({agent,messages},async()=>({kind:'enter',messages}))
    return decision.messages[1]?.content[0].text
  }
  const finish=(reason='completed')=>hooks['subagent/end']({...children.shift(),stopReason:reason})
  return {ctx,rpc,run,chat,agent,calls,finish}
}
const role={kind:'role',name:'月报复核员',description:'核对明细',terms:'月报复核',check:'核对金额',skills:['report']}
const pass={verdict:'pass',evidence:'月报第 3 行与导出明细一致'}

test('user instructions, active plan, manual controls and subagents limit execution',async t=>{
  const {chat,run,agent,ctx,rpc}=rig(t)
  const task='请评审代码变更并检查兼容性'
  const preview=plan({ids:['dsh-excel'],task:'只给方案，核对 Excel'})
  assert.doesNotMatch(preview,/start|dispatch/)
  assert.match(preview,/不委派/)
  assert.equal(await chat('Excel 是什么'),undefined)
  assert.equal(await chat('不要组队，帮我检查 Excel'),undefined)
  await assert.rejects(run('start',{task,team:'review'}))
  assert.match(await chat('只给方案，制作 Excel 表格'),/仅给出建议/)
  await assert.rejects(run('start',{task,team:'review'}))
  assert.match(await chat('用专家团队单人评审代码'),/parallel=false/)
  ctx.planMode={get:()=>({active:true})}
  await assert.rejects(run('start',{task,team:'review'}))
  delete ctx.planMode
  await rpc('settings',{policy:'manual',learning:true,libRev:0})
  assert.equal(await chat(task),undefined)
  assert.match(await chat('请专家团队评审代码'),/agency_team start/)
  agent.session.header.delegationDepth=1
  assert.equal(await chat(task),undefined)
  await assert.rejects(run('status'))
})

test('two native starts, delivery notices, capacity, optimistic review and isolated retries',async t=>{
  const {run,calls,finish,rpc,chat}=rig(t)
  const start=await run('start',{team:'review',task:'评审私有样本REDACTED'})
  assert.equal(start.capacity,2)
  assert.ok(!JSON.stringify(start).includes('REDACTED'))
  const watch=rpc('watch',{rev:start.revision,runId:start.runId,libRev:0})
  await run('dispatch',{...start,context:'只读复核差异'})
  assert.equal((await watch).changed,true)
  assert.equal(calls.length,2)
  assert.equal(new Set(calls.map(c=>c.name)).size,2)
  assert.ok(calls.every(c=>c.prompt.includes('只读复核差异')))
  await assert.rejects(run('dispatch',{...start,context:'repeat'}))
  let status=await run('status')
  assert.deepEqual(status.results.map(r=>r.state),['running','running','pending'])
  await assert.rejects(run('review',{...status,...pass}))
  finish()
  finish('error')
  status=await run('status')
  await assert.rejects(run('review',{...status,...pass}))
  status=await run('review',{...status,verdict:'fail',target:status.results[1].id,evidence:'未返回空数据的验证依据'})
  assert.deepEqual(status.results.map(r=>r.state),['retained','pending','pending'])
  await run('pause',status)
  await assert.rejects(run('dispatch',{...await run('status'),context:'paused'}))
  status=await run('resume',await run('status'))
  await run('dispatch',{...status,context:'补测空数据'})
  finish()
  finish()
  status=await run('status')
  await assert.rejects(run('review',{...status,...pass,stage:0}))
  await assert.rejects(run('review',{...status,...pass,evidence:'完成'}))
  assert.equal((await run('review',{...status,...pass})).state,'completed')
  assert.equal((await rpc()).library.drafts.length,1)
  assert.equal((await rpc('snapshot',{sessionId:'b'})).history.length,0)
  assert.match(await chat('继续上次任务'),/同会话记录/)
  const done=await run('status')
  await rpc('feedback',{...done,libRev:1,vote:1})
  assert.equal((await rpc()).library.scores.review,1)
  await rpc('clear',await run('status'))
  assert.equal((await rpc()).history.length,0)
})

test('owner edits, catalog restrictions, proposals and version restore',async t=>{
  const {agent,rpc,chat,run}=rig(t)
  await assert.rejects(rpc('snapshot',{},'viewer'))
  agent.session.seq=1
  agent.session.eventAt=()=>({type:'user/message',data:{source:{kind:'skill-catalog',entries:[{name:'report'}]}}})
  assert.deepEqual((await run('native')).skills.map(s=>s.name),['report'])
  await run('propose',{definition:JSON.stringify(role)})
  const pending=(await rpc()).library
  assert.equal(pending.roles.length,0)
  await rpc('adopt',{libRev:1,key:pending.drafts[0].key})
  const first=(await rpc()).library.roles[0]
  await rpc('save',{libRev:2,item:{...first,name:'月报分析员'}})
  await assert.rejects(rpc('save',{libRev:2,item:first}))
  await rpc('restore',{libRev:3,id:first.id,version:1})
  assert.deepEqual((await rpc()).library.roles[0],{...first,version:3})
  const flow={kind:'flow',name:'季度报告',steps:[{title:'合并',ids:[first.id,'dsh-excel'],check:'总额和逐行数据相等'}]}
  await rpc('save',{libRev:4,item:flow})
  await assert.rejects(rpc('remove',{libRev:5,id:first.id}))
  assert.match(await chat('帮我生成季度报告'),/my-/)
  const status=await run('start',{task:'帮我生成季度报告'})
  assert.deepEqual(status.jobs[0].skills,['report'])
  const retry=await run('review',{...status,verdict:'fail',target:first.id,evidence:'总额和明细相差一元'})
  await run('review',{...retry,...pass})
  assert.deepEqual((await rpc()).library.drafts.map(d=>d.item.kind),['role','flow'])
  agent.session.eventAt=()=>({type:'user/message',data:{source:{kind:'skill-catalog',entries:[]}}})
  await assert.rejects(run('start',{task:'生成季度报告'}),/缺少/)
  agent.session.header.cwd='project-b'
  assert.equal((await rpc()).library.roles.length,0)
})

test('disk reopen, transaction rollback and revision conflicts',t=>{
  const dir=mkdtempSync(join(tmpdir(),'agency-db-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'library.sqlite')
  const first=new AgencyStore(file)
  const lib=first.library('a')
  first.save('a',lib)
  first.close()
  const db=new AgencyStore(file)
  try{
    assert.equal(db.library('a').rev,1)
    assert.throws(()=>db.atomic(()=>{db.save('a',lib);throw Error('rollback')}))
    assert.equal(db.routing('a').rev,1)
    assert.throws(()=>db.save('a',lib))
    const copy=db.library('a')
    db.save('a',copy)
    assert.equal(db.routing('a').rev,2)
  }finally{db.close()}
})

test('all scenarios reach acceptance, attempts stop at the retry ceiling',()=>{
  const lib={roles:[],flows:[],scores:{},policy:'smart',learning:true}
  for(const team of teams){
    const run=createRun({team:team.id,task:'完成本次任务',mode:'full'},lib,null,[])
    for(const s of run.stages)review(run,{runId:run.id,revision:run.rev,stage:s.stage,...pass})
    assert.equal(run.state,'completed')
  }
  const run=createRun({task:'检查测试',team:'review'},lib,null,[])
  for(let i=0;i<4;i++)review(run,{runId:run.id,stage:1,verdict:'fail',evidence:'仍未查明测试失败位置'})
  assert.equal(run.state,'blocked')
  assert.equal(route('只要方案，检查 Excel',lib).intent,'recommend')
})

test('composer is the only registered entry and the sample is outside the install package',()=>{
  const src=readFileSync('web/panel.jsx','utf8')
  assert.match(src,/conversation\.input\.left/)
  assert.doesNotMatch(src,/sidebar\.panellist|slots.inject\('main'/)
  assert.ok(!JSON.parse(readFileSync('package.json')).files.includes('docs'))
})

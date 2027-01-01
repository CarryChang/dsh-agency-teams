/** Exercise the shipped adapter with an installed DSH SDK and simulated caller scope. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire,registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { join,resolve } from 'node:path'

test('native DSH defineTool accepts the adapter and enforces the schema',async t=>{
  const root=process.env.DSH_TEST_MODULES
  if (!root) return t.skip('Set DSH_TEST_MODULES to the DSH node_modules path')
  const require=createRequire(join(resolve(root),'host.js'))
  const peer='@deepseek-ai/dsh-tools'
  const url=pathToFileURL(require.resolve(peer)).href
  const llm=pathToFileURL(require.resolve('@deepseek-ai/dsh-llm')).href
  const hooks=registerHooks({resolve(name,ctx,next){
    if(name==='@deepseek-ai/dsh-llm') return {url:llm,shortCircuit:true}
    if(name===peer) return {url,shortCircuit:true}
    return next(name,ctx)
  }})
  t.after(()=>hooks.deregister())
  const {apply}=await import(pathToFileURL(resolve(process.env.DSH_TEST_PLUGIN||'.','src/index.js')).href)
  const state={}, effects=[]
  function service(key){return {register(value){state[key]=value; return ()=>{delete state[key]}}}}
  const ctx={skills:service('skill'),tools:service('tool'),effect(fn){effects.push(fn())},on(){},get(){},inject(names,fn){if(names.includes('skills'))fn(ctx)}}
  apply(ctx)
  assert.equal(state.skill.name,'dsh-agency-teams')
  assert.match(state.skill.content,/prepare/)
  assert.equal(state.tool.name,'agency_team')
  const cancel=new AbortController()
  const run=args=>state.tool.execute(args,{signal:cancel.signal}).then(JSON.parse)
  assert.equal((await run({action:'role',id:'dsh-trace'})).method,'pstack-trace')
  assert.equal((await run({action:'recommend',task:'小红书'})).members[0].id,'marketing-xiaohongshu-operator')
  assert.equal((await run({action:'prepare',team:'feature',task:'实现'})).stages.length,3)
  await assert.rejects(run({action:'nonexistent'}))
  cancel.abort()
  await assert.rejects(run({action:'teams'}))
  effects.reverse().forEach(fn=>fn())
  assert.deepEqual(state,{})
  const load=async id=>import(pathToFileURL(require.resolve('@deepseek-ai/'+id)).href)
  const {Context}=await load('cordis')
  const ctxLive=new Context()
  ctxLive.provide('systemPrompt',{tools(){}})
  const mounted=[]
  t.after(async()=>{for(const fork of mounted.reverse()) await fork.dispose()})
  for(const entry of [(await load('dsh-skill')).default,(await load('dsh-tools')).default,
    await load('dsh-tool-registry-native'),await import(pathToFileURL(resolve(process.env.DSH_TEST_PLUGIN||'.','src/index.js')).href)]) {
    const fork=ctxLive.plugin(entry)
    mounted.push(fork)
    await fork
  }
  assert.equal((await ctxLive.skills.get('dsh-agency-teams')).name,'dsh-agency-teams')
  const native=ctxLive.tools.get('agency_team')
  assert.ok(native)
  const result=JSON.parse(await native.execute({action:'teams'},{signal:new AbortController().signal}))
  assert.equal(result.teams.length,31)
  await mounted.pop().dispose()
  assert.equal(ctxLive.tools.get('agency_team'),undefined)
  assert.equal(await ctxLive.skills.get('dsh-agency-teams'),undefined)
  t.diagnostic('Cordis, DSH native registry and skill registry mounted and disposed')
})

/** Local, keyless timings. Isolates coordinator work from provider latency. */
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {AgencyStore} from '../src/store.js'
import {route} from '../src/intent.js'
import {createRun} from '../src/run.js'

const dir=mkdtempSync(join(tmpdir(),'agency-timing-'))
const db=new AgencyStore(join(dir,'library.sqlite'))
function measure(name,fn){
  const times=[]
  for(let i=0;i<550;i++){
    const start=performance.now()
    fn(i)
    if(i>=50) times.push(performance.now()-start)
  }
  times.sort((a,b)=>a-b)
  console.log(name,'p50',times[249].toFixed(3),'ms, p95',times[474].toFixed(3),'ms')
}
try{
  const task='检查 Excel 发票并生成月度汇总和异常清单'
  const lib=db.library('sample')
  const args={task,team:'feature',mode:'sprint'}
  const run=createRun(args,lib,null,[])
  db.run('sample','chat',run)
  measure('Chat + SQLite',()=>route(task,db.routing('sample'),db.latest('sample','chat')))
  measure('Build full-stack sprint',()=>createRun(args,lib,null,[]))
  measure('Save run to disk',()=>db.run('sample','chat',run))
  lib.roles=Array.from({length:1000},(_,i)=>({name:'自建专家'+i,terms:'示例关键词'+i,id:'my-'+i,description:'汇总月报',check:'逐项核对',skills:[]}))
  db.save('sample',lib)
  measure('Chat + SQLite + 1000 personal roles',()=>route(task,db.routing('sample'),db.latest('sample','chat')))
}finally{
  db.close()
  rmSync(dir,{recursive:true,force:true})
}

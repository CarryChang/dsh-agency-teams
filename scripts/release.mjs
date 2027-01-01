/** Build, test and audit the exact npm package, then write its SHA-256. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync,writeFileSync } from 'node:fs'
import pkg from '../package.json' with { type: 'json' }

const npm=process.env.npm_execpath
if (!npm) throw Error('Use npm run pack:release')
const run=(args)=>execFileSync(process.execPath,args,{windowsHide:true,encoding:'utf8'})
run(['web/build.mjs'])
console.log(run(['--test','test/*.test.js']))
const [pack]=JSON.parse(run([npm,'pack','--ignore-scripts','--json']))
const paths=pack.files.map(file=>file.path)
if(!paths.includes('skills/dsh-agency-teams/SKILL.md') || !paths.includes('src/directory.js')) throw Error('Missing skill or directory')
const roles=JSON.parse(readFileSync('src/roles.json','utf8'))
for (const role of roles) if(!paths.includes('src/guides/'+role.id+'.json')) throw Error('Missing '+role.id)
for(const path of ['LICENSE','NOTICE','README.md','README.zh-CN.md','docs/PSTACK-LICENSE','docs/PSTACK-NOTICE','src/index.js','src/host.js','src/intent.js','src/personal.js','src/run.js','src/store.js','src/roles.json','src/teams.js','src/tool.js','src/core.js','cordis.patch.yml','lib/client.js','lib/lucide-LICENSE']) {
  if(!paths.includes(path)) throw Error('Missing '+path)
}
if(paths.includes('docs/index.html')) throw Error('Standalone demo must ship separately')
for(const path of paths) {
  if(!['package.json',...pkg.files].some(allowed=>path===allowed||path.startsWith(allowed+'/')) || /(^|\/)\.|\.pem$|\.key$|\.map$/.test(path)) throw Error('Unexpected '+path)
}
const file=pack.filename
const checksum=createHash('sha256').update(readFileSync(file)).digest('hex')
writeFileSync(file+'.sha256',checksum+'  '+file+'\n')
console.log(file,checksum)

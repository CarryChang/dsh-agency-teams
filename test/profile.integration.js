/** Smoke test the same tarball users install without touching their DSH home. */
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import pkg from '../package.json' with { type: 'json' }

test('DSH Web installs and removes the bundled patch', t => {
  const home = mkdtempSync(join(tmpdir(),'agency-profile-'))
  t.after(()=>rmSync(home,{recursive:true,force:true,maxRetries:3}))
  copyFileSync(pkg.name+'-'+pkg.version+'.tgz',join(home,'teams.tgz'))
  function dsh(...args) {
    const win = process.platform==='win32'
    return execFileSync(win?'cmd.exe':'dsh',win?['/d','/c','dsh',...args]:args,{
      cwd:home, env:{...process.env, DSH_HOME:home},encoding:'utf8',windowsHide:true,timeout:150000,
    })
  }
  const installed = () => /^\s*-?\s*id: dsh-agency-teams\s*$/m.test(dsh('--profile','web','--dump-config'))
  t.diagnostic(dsh('--version').trim())
  assert.equal(installed(),false)
  dsh('plugin','--profile','web','add','./teams.tgz')
  assert.equal(installed(),true)
  if (process.env.DSH_TEST_MODULES) {
    const target=join(home,'profiles','web','node_modules',pkg.name)
    const env={...process.env,DSH_HOME:home,DSH_TEST_PLUGIN:target}
    delete env.NODE_TEST_CONTEXT
    execFileSync(process.execPath,['--test','test/host.integration.js'],{
      windowsHide:true,timeout:30000,env,stdio:'inherit',
    })
  }
  dsh('plugin','--profile','web','remove',pkg.name)
  assert.equal(installed(),false)
})

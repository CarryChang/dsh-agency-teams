/** Read-only Cordis adapter for DSH. */
import { defineTool } from '@deepseek-ai/dsh-tools'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { query } from './tool.js'

export const name = 'dsh-agency-teams'
export const inject = ['tools']

/** @param {object} ctx Cordis registration scope. */
export function apply(ctx) {
  ctx.inject(['skills'], scope => {
    const file = new URL('../skills/dsh-agency-teams/SKILL.md',import.meta.url)
    const source = readFileSync(file,'utf8').replaceAll('\r\n','\n')
    const match = /^---\nname: dsh-agency-teams\ndescription: ([^\n]+)\n---\n([\s\S]+)$/.exec(source)
    if (!match) throw Error('Invalid dsh-agency-teams skill')
    scope.effect(() => scope.skills.register({
      name, provider:name, source:'runtime', path:fileURLToPath(file),
      description:match[1], content:match[2].trim(),
      invocation:{modelInvocable:true,userInvocable:true},
    }))
  })
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'agency_team', host: 'independent',
    description: 'DSH 专家团队。复杂任务用 recommend 和 task 推荐成员。teams 列出模板，search 按 query 或 department 查找，role 按 id 读取工作要点。只要计划时用 plan。执行时用 prepare 传 task 及 team 或 members，一次返回所选方法、实时并发容量和分阶段委派参数。多人默认使用 DSH 原生子 Agent 并行执行独立任务，遵守当前权限与用户限制。此工具只做准备，收到真实结果再汇报。',
    isConcurrencySafe: () => true,
    parameters: {
      action: { type:'string', required:true, enum:['teams','search','role','recommend','plan','prepare'] },
      query: { type:'string', description:'Chinese name, role ID, keyword or abbreviation.' },
      department: { type:'string', description:'Exact Chinese department returned by teams.' },
      page: { type:'integer', description:'Search page starting at 1, twelve results per page.' },
      id: { type:'string', description:'Exact role ID for role.' },
      team: { type:'string', description:'Recipe ID for plan.' },
      members: { type:'string', description:'Comma separated list of 1–8 unique role IDs, overrides recipe membership.' },
      task: { type:'string', description:'User goal for recommend or plan.' },
      mode: { type:'string', enum:['micro','sprint','full'] },
      parallel: { type:'boolean', description:'Defaults to true for teams. Pass false for single-agent execution.' },
    },
    output: { schema: { type:'string' }, render: (_args,text) => [{ type:'text', text }] },
    async execute(args,exec) {
      exec.signal.throwIfAborted()
      try { return JSON.stringify(query(args,ctx,exec)) }
      catch (error) { return JSON.stringify({ error:error.message }) }
    },
  })))
}

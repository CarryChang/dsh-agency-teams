/** Session-aware Cordis adapter for DSH. */
import { defineTool } from '@deepseek-ai/dsh-tools'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { coordinator } from './host.js'
import { createUserMessage } from '@deepseek-ai/dsh-llm'

export const name = 'dsh-agency-teams'
export const inject = ['tools']

/** @param {object} ctx Cordis registration scope. */
export function apply(ctx) {
  const service=coordinator(ctx,{createUserMessage})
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
  ctx.inject(['commands'], scope => {
    scope.effect(() => scope.commands.register({
      name: 'experts',
      description: '列出专家团队，或按任务推荐团队和专家。',
      input: { hint: '可选任务目标' },
      async handler(invocation) {
        const task = invocation.rawInput.trim()
        const value = await service.execute(task ? { action: 'recommend', task } : { action: 'teams' }, {
          agent: invocation.agent,
          signal: invocation.signal,
        })
        if (task) {
          const teams = value.teams ?? []
          const members = value.members ?? []
          const lines = teams.slice(0, 3).map(team => `- ${team.name}（${team.id}）${team.goal ? ` · ${team.goal}` : ''}`)
          return { kind: 'success', text: [`任务：${task}`, lines.length ? '推荐团队：' : '没有找到匹配团队。', ...lines, members.length ? `可用专家：${members.slice(0, 8).map(member => member.name ?? member.id).join('、')}` : ''].filter(Boolean).join('\n') }
        }
        const teams = value.teams ?? []
        return { kind: 'success', text: ['可用专家团队：', ...teams.map(team => `- ${team.name}（${team.id}） · ${team.goal}`)].join('\n') }
      },
    }))
  })
  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'agency_team', host: 'independent',
    description: 'DSH 专家协作。复杂目标用 recommend(task)，查询 teams / role(id) / search(query) / skills(query) / native（可调用 Skill）/ personal（个人库）。仅规划用 plan，静态分工用 prepare。执行用 start(task, team 或 members)；status 查进度，dispatch 通过原生子 Agent 派发只读工作，等待完成通知，主 Agent 核实结果后 review。evolve 审查重复返工信号并生成待确认改进建议。受权限、模式与容量限制。pause/resume/cancel 控制后续调度。propose 仅存待用户确认的草案。',
    isConcurrencySafe: () => false,
    parameters: {
      action: { type:'string', required:true, enum:['teams','search','skills','role','recommend','plan','prepare','native','personal','export','evolve','propose','start','status','dispatch','review','pause','resume','cancel','trial'] },
      runId: { type:'string', description:'Current run ID for dispatch, review and controls.' },
      revision: { type:'integer', description:'Latest revision from status, required with runId.' },
      stage: { type:'integer', description:'Current stage for dispatch and review.' },
      context: { type:'string', description:'Minimal goal and upstream inputs for parallel work. No secrets.' },
      target: { type:'string', description:'Role ID to retry on failure.' },
      verdict: { type:'string', enum:['pass','fail','blocked'] },
      verifier: { type:'string', enum:['lead'], description:'Required for lead verification stages.' },
      evidence: { type:'string', description:'Verifiable artifact, check and result, up to 1200 characters. Saved locally.' },
      definition: { type:'string', description:'JSON draft {kind:role,name,terms,description,check,skills:string[],writes:string[],verification:self|peer|lead} or {kind:flow,name,terms,steps:[{title,ids:string[],check}]}. Include id and version for edits.' },
      query: { type:'string', description:'Chinese name, role ID, keyword or abbreviation.' },
      department: { type:'string', description:'Exact Chinese department returned by teams.' },
      external: { type:'boolean', description:'For skills only, list application references. Availability requires checking host tools and account permissions.' },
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
      try { return JSON.stringify(await service.execute(args,exec)) }
      catch (error) { exec.signal.throwIfAborted();return JSON.stringify({ error:error.code?'请检查专家库和宿主连接':error.message }) }
    },
  })))
}

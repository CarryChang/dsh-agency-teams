import { byId, departments, plan, search, teams, recommend } from './core.js'
import { readFileSync } from 'node:fs'
import { catalog } from './catalog.js'
import { methods } from './methods.js'
import { suggest } from './directory.js'
import { capacity,prepare } from './runtime.js'

function summary(role) {
  const { id, name, department, description } = role
  return { id, name, department, description }
}

/** Only catalog entries supply the path to a bundled role guide. */
export function query(args,ctx,exec) {
  const { action, id, department, task, mode, parallel=true } = args
  if (action === 'skills') return catalog(args.query,args.external,args.page)
  if (action === 'teams') return { departments, teams: teams.map(({id,name,goal,ids}) => ({ id,name,goal,ids })) }
  if (action === 'role') {
    if (!byId.has(id)) throw Error('角色不存在，请用 search 查找角色 ID。')
    const role=byId.get(id)
    try {
      const guide=JSON.parse(readFileSync(new URL('./guides/'+role.id+'.json',import.meta.url),'utf8'))
      if (!Array.isArray(guide) || !guide.length || guide.some(s=>typeof s!=='string' || !s.trim())) throw Error()
      return { ...role,guide, practices:methods.filter(m=>m.ids.includes(role.id)).map(({ids,...method})=>method) }
    } catch { throw Error('无法读取该专家要点。请使用其他角色或重新安装完整插件包。') }
  }
  if (action === 'search') {
    if (department && !departments.includes(department)) throw Error('部门不存在，请用 teams 查看部门名称。')
    const list = search(args.query, department)
    const page = args.page ?? 1
    if (!Number.isSafeInteger(page) || page < 1 || page > Math.max(1,Math.ceil(list.length/12))) throw Error('页码超出范围，请从第 1 页开始。')
    return { page, total:list.length, results:list.slice((page-1)*12,page*12).map(summary) }
  }
  if (action === 'recommend') {
    if (!task?.trim()) throw Error('请填写 task 描述任务。')
    return { members:suggest(task), teams:recommend(task).slice(0,3).map(({team,matches,ids}) => ({id:team.id, name:team.name, matches, goal:team.goal, ids})) }
  }
  if (action !== 'plan' && action !== 'prepare') throw Error('请使用 teams、recommend、search、skills、role、prepare 或 plan。')
  const team = teams.find(t => t.id === args.team)
  if (args.team && !team) throw Error('预设团队不存在，请用 teams 查询。')
  const matched=team && task?.trim() && recommend(task).find(row=>row.team===team)
  const ids = args.members?.split(/[,，]/).map(s => s.trim()) ?? matched?.ids ?? team?.ids
  const request={ids,task,team,mode,parallel,advisory:args.advisory}
  const text=plan(request)
  if (action==='plan') return {plan:text}
  const runtime=parallel && ids.length>1 ? capacity(ctx,exec) : {available:0}
  return prepare(request,runtime,id=>query({action:'role',id}))
}

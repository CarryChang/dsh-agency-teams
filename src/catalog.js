/** Local skill directory shared by Web and agency_team. */
import { roles, byId, teams } from './core.js'
import { methods, applications } from './methods.js'

const pstack=roles.filter(r=>r.method).map(r=>({
  title:r.name,skills:[r.method],ids:[r.id],terms:['PStack'],check:r.output,
}))

/** Curated workflows and the original PStack practices. */
export const library=[...methods,...pstack]

/** Filter a bounded page of practices or external reference names.
 * @param {string} query Search text.
 * @param {boolean} external List external references only.
 * @param {number} page One-based page number.
 * @returns {object} Matching entries and total.
 */
export function catalog(query='',external=false,page=1) {
  const terms=query.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean)
  const candidates=external?applications:library
  const matches=candidates.filter(item=>{
    if(!terms.length) return true
    if(typeof item==='string') return terms.every(t=>item.includes(t))
    const text=[item.title,...item.skills,...item.terms,...item.ids.map(id=>byId.get(id).name)].join(' ').toLowerCase()
    return terms.every(t=>text.includes(t))
  })
  if(!Number.isSafeInteger(page)||page<1||page>Math.max(1,Math.ceil(matches.length/12))) throw Error('页码超出范围，请从第 1 页开始。')
  const results=matches.slice((page-1)*12,page*12).map(item=>{
    if(typeof item==='string') return {title:item,ids:teams.find(t=>t.id==='automation').ids,check:'仅为应用索引，使用前核对实际工具、连接和授权。'}
    return item
  })
  return {page,total:matches.length,results}
}

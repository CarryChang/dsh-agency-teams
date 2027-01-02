/** Local intent routing. A suggestion never grants tool access. */
import { recommend, byId, previewOnly } from './core.js'
import { suggest } from './directory.js'
import { personalMatches } from './personal.js'

const skip=/不用专家|不要.{0,5}专家|不启用团队|不要组队|别组队|无需团队|关闭专家|no (?:team|agents?)\b/i
const explain=/怎么拼|什么意思|是什么|解释一下|有什么区别|怎么读|只想知道|^what (?:is|are)\b/i
const follow=/刚才|上次|上一个|上一版|接着|继续|其他不动|只改|重新验收|沿用|再改|接下来|上一轮|上面的|这份结果|previous|continue\b/i
const explicit=/专家团|组队|请.{0,4}专家|调用专家|协同完成|agency_team|^\/dsh-agency-teams/i
const solo=/parallel=false|单人|单个?\s*agent|不(?:用|要|启用)并行|禁止委派|不要委派|不(?:用|要).{0,3}子\s*agent/i
const ambiguous=/评审|审查|分析|设计/
const codeObject=/代码|代码变更|diff|\bpr\b|合并|接口兼容|回归风险|补丁/
const reviewObject=/方案|规划|需求|设计|计划|文档/
const taskObject=/代码|方案|需求|网页|界面|页面|数据|指标|产品|文档|接口|架构|流程|营销|Excel|PDF|PPT|插件|发布|工单|测试|技能|推理|GPU|模型/

/** Prefer direct answers and user limits over keyword matches.
 * @param {string} task Direct user text.
 * @param {object} lib Workspace preferences and saved definitions.
 * @param {object} last Last run in this session.
 * @returns {object} Routing decision including an optional suggested team.
 */
export function route(task,lib,last) {
  const text=task.normalize('NFKC').trim()
  const manual=explicit.test(text)
  if(skip.test(text)||(!manual&&lib.policy==='manual')) return {intent:'direct',off:true}
  if(!text||(!manual&&explain.test(text))) return {intent:'direct',readOnly:true}
  const onlyPlan=previewOnly(text)||lib.policy==='recommend'
  const parallel=!solo.test(text)
  if(!manual&&ambiguous.test(text)&&!codeObject.test(text)&&!taskObject.test(text)) {
    return {intent:'direct',readOnly:true,clarify:true,question:'要对代码还是方案进行评审？',parallel}
  }
  if(!manual&&/评审|审查/.test(text)&&reviewObject.test(text)&&!codeObject.test(text)) {
    return {intent:'direct',readOnly:true,clarify:true,question:'要对代码还是方案进行评审？',parallel}
  }
  const continuation=last&&follow.test(text)
  const saved=personalMatches(lib,text)[0]
  const templates=recommend(text)
  if(lib.learning) templates.sort((a,b)=>b.score-a.score||
    ((lib.scores[b.team.id]||0)+b.team.ids.reduce((sum,id)=>sum+(lib.roleScores?.[id]||0),0))-
    ((lib.scores[a.team.id]||0)+a.team.ids.reduce((sum,id)=>sum+(lib.roleScores?.[id]||0),0)))
  const best=templates[0]
  const signals=[]
  let confidence=0
  let team=best?.team.id
  let name=best?.team.name
  let reason=best?.matches.join('、')
  if(best?.matches.length){
    signals.push('任务关键词命中 '+best.matches.slice(0,3).join('、'))
    confidence+=Math.min(.45,best.matches.length*.18)
  }
  if(continuation&&(!best||last.state==='running'||last.state==='paused')){
    team=last.team
    name=last.name
    reason='沿用本会话上次分工，仅修改指定部分'
    signals.push('延续当前会话')
    confidence+=.35
  }
  if(saved){
    team=saved.item.id
    name=saved.item.name
    reason=saved.hits.join('、')
    signals.push('个人团队命中 '+saved.hits.slice(0,3).join('、'))
    confidence+=.35
  }
  if(!team){
    const first=suggest(text)[0]
    if(first&&byId.has(first.id)){
      team=first.id
      name=first.name
      reason=first.reason
      signals.push('专家目录命中')
      confidence+=.2
    }
  }
  if(!team&&!manual) return {intent:'direct',readOnly:onlyPlan,parallel}
  const directAction=/排查|复现|修复|写|制作|整理|生成|实现|开发|验证|优化|改造|创建|对比|导出|汇报|调研|部署|发布|帮我/
  const strong=saved||continuation||manual||best?.team.steps||best?.matches.filter(word=>word.length>2).length>1||
    codeObject.test(text)||(directAction.test(text)&&(!ambiguous.test(text)||taskObject.test(text)))
  if(codeObject.test(text)){signals.push('任务包含明确交付对象');confidence+=.2}
  if(directAction.test(text)){signals.push('任务包含执行动词');confidence+=.12}
  confidence=Math.min(1,Number(confidence.toFixed(2)))
  if(!strong&&lib.policy!=='active') return {intent:'direct',readOnly:onlyPlan,parallel,confidence,signals}
  const intent=onlyPlan?'recommend':'work'
  return {intent,team,name,reason,parallel,previous:continuation?last.id:undefined,confidence,signals}
}

/** Compact instruction recorded with the same Session as the triggering message.
 * @param {object} choice Routing result.
 * @param {object} last Same-session run.
 * @returns {string} An empty string leaves ordinary questions alone.
 */
export function hint(choice,last){
  if(choice.intent==='direct') return choice.clarify?'专家协作建议：'+choice.question:''
  const lines=['专家协作建议（不增加用户授权）。']
  if(choice.team&&choice.team!=='custom') lines.push('匹配 ID '+choice.team+'。')
  if(choice.previous) lines.push('先用 agency_team status 查看同会话记录，仅处理变化，核实旧成果仍可复用。')
  if(choice.intent==='recommend') lines.push('仅给出建议或计划，不执行、不委派。')
  else if(choice.previous&&['running','paused'].includes(last?.state)) lines.push('继续现有任务，不重复启动。')
  else lines.push('调用 agency_team start，传用户原始任务和匹配 ID 为 team。按返回阶段完成后用 review 提交验收证据。简单问题直接回答。')
  if(!choice.parallel) lines.push('使用 parallel=false，禁止委派。')
  return lines.join('')
}

import { methods, includesTerm } from './methods.js'
import { roles, byId, recommend } from './core.js'

const domains = {
  '推理与高性能计算部':'推理引擎、GPU 调优、精度与性能验收',
  '工程部':'应用开发、基础架构、数据与硬件',
  '产品部':'需求发现、优先级与迭代规划',
  '设计部':'用户研究、视觉设计与原型',
  '测试部':'用例、性能、无障碍和验收证据',
  '营销部':'内容、增长、搜索与社交平台',
  '研究部':'文献整合、证据对照和研究摘要',
  '公司经营部':'战略、资源配置与经营决策',
  '项目管理部':'里程碑、依赖、会议和交接',
  '销售部':'客户发现、售前方案和投标',
  '付费媒体部':'广告创意、投放和转化归因',
  '金融部':'财务预测、发票和风险分析',
  '人力资源部':'招聘流程与绩效管理',
  '法务部':'合同条款整理与制度文稿',
  '供应链部':'采购、库存、物流和排产',
  '支持部':'客服、报表、运营和基础设施',
  '专项部':'行业咨询、知识管理和工作流',
  '空间计算部':'XR 交互、空间界面和沉浸体验',
  '游戏开发部':'玩法、关卡、叙事与引擎开发',
  '学术部':'统计方法、人文社科和学习规划',
  '医疗健康部':'证据整理、卫生体系与创新研究',
  'GIS部':'地图、空间数据、遥感与质检',
  '安全部':'防护设计、合规记录和维护方案',
}
export const groups = Object.entries(domains).map(([name,scope])=>({
  name,scope,count:roles.filter(r=>r.department===name).length,
}))

const signals = {
  'agents-orchestrator':'并行分工 多智能体 多 agent 多agent 并行协作',
  'specialized-mcp-builder':'mcp',
  'dsh-eval':'触发率 误触发 技能评测',
  'dsh-inference':'evoinfer 推理优化 推理加速',
  'dsh-kernel':'kernel cuda 算子调优',
  'dsh-benchmark':'推理性能 abba',
  'dsh-slides':'ppt pptx 幻灯片',
  'dsh-excel':'excel xlsx',
  'dsh-pdf':'pdf 扫描件',
  'dsh-word':'word docx',
  'finance-invoice-manager':'发票 票据',
  'testing-test-automation-engineer':'playwright 测试驱动 tdd',
  'dsh-debug':'debug 调试 修复 重复扣减 重复下单 根因 偶发 故障定位 排查 bug 报错 复现异常',
  'dsh-trace':'trace 为什么 调用链 配置没生效 覆盖关系 配置优先级 只解释 只读解释',
  'dsh-verification':'验收交付物 发布包 安装包 验证安装 真的能装 验收插件',
  'dsh-migration':'重构 接口迁移 迁移调用方 保留现有行为 简化旧接口',
  'dsh-feature-delivery':'批量导出 跨模块 新功能 端到端',
  'testing-performance-benchmarker':'性能 耗时 延迟 变慢 提速 瓶颈',
  'engineering-software-architect':'架构 设计接口 状态机 方案对比 断线重试',
  'chief-executive-officer':'ceo',
  'chief-technology-officer':'cto',
  'chief-financial-officer':'cfo',
  'product-manager':'pm prd 产品需求 需求文档 需求评审 验收条件 验收标准',
  'engineering-frontend-developer':'前端 vue react angular 浏览器 css',
  'engineering-backend-architect':'后端 服务端 微服务',
  'engineering-database-optimizer':'sql 数据库优化 慢查询',
  'engineering-wechat-mini-program-developer':'小程序',
  'marketing-wechat-operator':'公众号 微信图文',
  'marketing-xiaohongshu-operator':'小红书 种草',
  'marketing-douyin-strategist':'抖音',
  'engineering-code-reviewer':'代码评审 代码审查 review 审查 补丁 评审代码',
  'testing-api-tester':'接口测试 api测试',
  'design-ui-designer':'ui 页面设计 视觉设计',
  'design-ux-researcher':'ux 用户调研 用户访谈',
  'research-synthesist':'综述 文献',
  'academic-statistician':'统计分析 假设检验 样本量',
  'legal-contract-reviewer':'合同',
  'engineering-technical-writer':'技术文档 readme',
  'engineering-embedded-firmware-engineer':'固件',
  'engineering-rag-pipeline-engineer':'rag 检索增强',
  'support-analytics-reporter':'数据分析 报表',
}
const terms = roles.map(role=>{
  const name = role.name.toLowerCase()
  const short = name.replace(/(开发者|运营专家|工程师|设计师|专家|分析师|架构师|顾问|研究员|策略师|管理师|开发工程师)$/,'')
  const skills=methods.filter(m=>m.ids.includes(role.id)).flatMap(m=>m.skills)
  const words = [name,role.id,role.method,...skills,...(signals[role.id] || '').split(' ')]
  if (short.length>=2 && !['ai','数据','产品','开发','内容','设计','应用','软件','客户','项目','技术','方案','营销'].includes(short)) words.push(short)
  return {role,words:[...new Set(words.filter(Boolean))].sort((a,b)=>b.length-a.length)}
})

/** Prefer explicit specialties, then fill gaps using the strongest recipe. */
export function suggest(task) {
  const text=task.normalize('NFKC').trim().toLowerCase()
  if (!text) return []
  const ranked=[]
  for(const {role,words} of terms) {
    const word=words.find(w=>includesTerm(text,w))
    if (word) ranked.push({id:role.id,reason:'匹配「'+word+'」',score:word.length+(word===role.name.toLowerCase() || word===role.method?20:0)})
  }
  if(!ranked.length) {
    for(const method of methods) {
      const term=[method.title,...method.terms].find(word=>word.length>=3 && includesTerm(text,word))
      if(term) for(const id of method.ids) ranked.push({id,reason:'匹配「'+term+'」',score:term.length})
    }
  }
  ranked.sort((a,b)=>b.score-a.score)
  const result=new Map(ranked.map(({id,reason})=>[id,reason]))
  const best=recommend(task)[0]
  if(best?.team.steps && !ranked.some(row=>row.score>=20)) {
    const preferred=ranked.filter(row=>best.ids.includes(row.id))
    result.clear()
    for(const {id,reason} of preferred) result.set(id,reason)
  }
  if (best) for(const id of best.ids) {
    if(!result.has(id)) result.set(id,best.team.assignments[id] || byId.get(id).description)
  }
  return [...result].slice(0,5).map(([id,reason])=>({id,name:byId.get(id).name,reason}))
}

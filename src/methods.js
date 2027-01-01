/** Searchable practice cards. Names identify references, never executable tools. */
import apps from './apps.json' with { type: 'json' }

function card(title, ids, skills, terms, check) {
  return { title, ids:ids.split(' '), skills:skills.split(' '), terms:terms.toLowerCase().split(' '), check }
}

/** Methods are grouped by the evidence a specialist should return. */
export const methods = [
  card('技能选用','dsh-context dsh-skill','ask-matt setup-matt-pocock-skills','技能选择 技能配置','先核对宿主能力和项目约定，说明适用与不适用的流程，不自动安装'),
  card('技能共享','dsh-skill automation-governance-architect','skill-share','共享技能','先检查敏感信息、来源与目标受众，未经授权只交付发布草稿'),
  card('目录整理','specialized-document-generator','file-organizer','文件整理 归档文件','先列出移动计划、冲突和重复文件，保留原件及撤销清单'),
  card('抽取与留档','project-management-experiment-tracker','raffle-winner-picker','随机抽取 抽奖','核对候选集合和去重规则，记录抽取方法与结果，保护参与者信息'),
  card('域名构思','design-brand-guardian','domain-name-brainstormer','域名','按品牌读音和受众筛选备选，分开标注已核实与未查询的状态'),
  card('社交文案','marketing-twitter-engager','twitter-algorithm-optimizer','推文优化','按受众和表达目标改写，标出可验证的互动假设，避免承诺曝光量'),
  card('视频素材管理','marketing-short-video-editing-coach','youtube-downloader','视频素材','核对用户提供的素材和使用权限，记录文件质量与剪辑范围'),
  card('操作向导','engineering-developer-tooling-engineer','wizard','交互向导','把需人工操作的步骤、检查点与中止恢复方法分开列出'),
  card('决策访谈与记录','engineering-software-architect','grill-with-docs','决策访谈','用具体输入核对分歧，将关键取舍和词汇记录到获准的文档'),
  card('日程与待办','chief-of-staff','ea','日程安排 待办整理','按依赖、截止日期及负责人整理待办，未授权不写入日历'),
  card('模块与测试迁移','dsh-migration','setup-ts-deep-modules migrate-to-shoehorn','模块迁移 测试迁移','检查模块入口、调用关系与测试数据类型，逐批验证兼容性'),
  card('版本库操作复核','engineering-git-workflow-master','git-guardrails-claude-code','git保护 操作保护','核对目标分支、未提交变更和回退方式，保留用户已有修改'),
  card('教学与练习','corporate-training-designer academic-study-planner','teach scaffold-exercises academy-guide','练习设计 教学 课程设计','从可观察的学习目标出发，安排示例、独立练习与反馈'),
  card('解释与理解检查','academic-study-planner','wait-what discernment-nudge','换个说法 理解检查','换一个具体例子解释同一概念，用反例检查误解'),
  card('模型 API 适配','engineering-ai-engineer','claude-api','claude api','检查已安装 SDK 与调用参数，区分离线检查和获准的真实请求'),
  card('需求访谈','product-manager design-ux-researcher','idea-refine interview-me grill-me grilling to-questionnaire','需求澄清 用户访谈 需求梳理','用会改变实现的反例澄清歧义，记录假设和非目标'),
  card('规格与验收','product-manager dsh-feature-delivery','spec-driven-development to-spec constraint-driven-development','prd 规格 验收条件 验收标准','为每项用户结果配一个成功样例和一个失败样例'),
  card('领域与接口','engineering-software-architect engineering-backend-architect','domain-modeling api-and-interface-design codebase-design','领域建模 接口设计 api','从调用者核对术语、状态归属、错误与兼容约定'),
  card('架构演进','engineering-software-architect dsh-migration','improve-codebase-architecture code-simplification deprecation-and-migration','重构 迁移 兼容','列出旧调用方、等价检查、迁移批次和回退点'),
  card('任务拆解','project-manager-senior product-sprint-prioritizer project-management-jira-workflow-steward','planning-and-task-breakdown to-tickets wayfinder triage','工单 拆解 拆分 jira 依赖','每项工单都能单独验收，写明阻塞项和负责人，只在授权后提交'),
  card('最小可用路径','dsh-feature-delivery engineering-rapid-prototyper','prototype implement implement-spec incremental-implementation','原型 实现 端到端','先打通一个可验证的用户操作，再覆盖边界和失败恢复'),
  card('测试驱动开发','testing-test-automation-engineer dsh-feature-delivery','test-driven-development tdd','tdd 测试驱动 红绿重构','先观察预期的失败，再做最小实现，重构后复跑原例'),
  card('浏览器回归','testing-test-automation-engineer testing-evidence-collector engineering-frontend-developer','browser-testing-with-devtools webapp-testing','playwright devtools 浏览器 回归测试','从用户入口复现，记录视口、控制台、交互前后结果和失败截图'),
  card('无障碍审核','testing-accessibility-auditor design-ui-designer','accessibility-engineering','无障碍 wcag 键盘','检查焦点顺序、标签、对比度和缩放后能否完成操作'),
  card('网页视觉与实现','design-ui-designer engineering-frontend-developer design-ui-finish-gate-reviewer','frontend-design frontend-ui-engineering gemini-frontend-design web-artifacts-builder artifacts-builder','网页 前端 响应式 落地页','按实际内容检查布局、空态、失败恢复和宽窄屏呈现'),
  card('根因排查','dsh-debug dsh-trace','debugging-and-error-recovery diagnosing-bugs','复现 根因 排查 bug','固定最短反馈路径，用正常对照排除竞争解释'),
  card('差异评审','engineering-code-reviewer testing-test-results-analyzer','code-review code-review-and-quality doubt-driven-development','审查 评审 review','给出能否定疑点的条件，并按影响排序已验证问题'),
  card('可复算的性能对照','testing-performance-benchmarker engineering-database-optimizer','performance-optimization','性能 慢查询 瓶颈','固定输入、缓存和输出口径，分段测量并报告波动'),
  card('变更交付','engineering-git-workflow-master engineering-devops-automator dsh-verification','git-workflow-and-versioning ci-cd-and-automation shipping-and-launch pr','ci/cd 发版 发布包 部署','核对产物、部署前提和回退验证，发布操作另行核对授权'),
  card('维护与防护','engineering-security-engineer engineering-privacy-engineer','security-and-hardening','防护 隐私 加固','核对权限、敏感信息最小化和维护记录'),
  card('可观测性','engineering-sre dsh-observability','observability-and-instrumentation langsmith-fetch','观测 调用耗时 langsmith','只使用获准的脱敏记录，按关联标识区分排队和执行耗时'),
  card('文档共创','engineering-technical-writer specialized-document-generator','documentation-and-adrs doc-coauthoring changelog-generator perfect-docs','技术文档 文档共创 变更日志 adr','对照实际行为更新说明，请读者按步骤验证结果'),
  card('多智能体协作','agents-orchestrator dsh-orchestration engineering-multi-agent-systems-architect','using-agent-skills software-factory loop-me','多智能体 并行分工 多agent 多代理','列出依赖、单一写入者、交接材料与失败恢复条件'),
  card('上下文交接','dsh-context agents-orchestrator','context-engineering handoff claude-handoff writing-for-agents','上下文 交接 handoff','只传必要材料，区分已核验事实、假设和待办'),
  card('技能编写与评测','dsh-skill dsh-eval testing-tool-evaluator','skill-creator','skill 技能 触发率 误触发','比较启用前后正反样例的触发结果、交付质量与成本'),
  card('MCP 工具开发','specialized-mcp-builder testing-api-tester','mcp-builder','mcp 工具协议','用真实客户端检查发现、参数、成功和错误结果，不凭注册成功判定可用'),
  card('跨应用自动化','specialized-workflow-architect automation-governance-architect','connect connect-apps','跨应用 自动化同步 同步到 slack','先查实际可用工具和连接，预览目标与差异，未经授权不写入、不发送'),
  card('文档修订','dsh-word specialized-document-generator legal-contract-reviewer','docx','word docx 修订 批注','对照原稿逐处核对修订和批注，保留原始副本'),
  card('PDF 提取','dsh-pdf specialized-document-generator','pdf','pdf 扫描件 ocr','保留页码和字段对应关系，单独标记识别不清的原文'),
  card('表格建模','dsh-excel finance-financial-analyst support-analytics-reporter','xlsx','excel xlsx 电子表格 公式','核对公式引用、输入单位与重算结果，标记未重算单元格'),
  card('演示汇报','dsh-slides design-visual-storyteller support-executive-summary-generator','pptx','ppt pptx 幻灯片 演示文稿','一页一个结论，逐页核对数据来源、遮挡和阅读顺序'),
  card('品牌规范','dsh-brand design-brand-guardian','brand-guidelines theme-factory','品牌 主题模板','提取用户指定的品牌规则，核对颜色、字体和图表样式'),
  card('生成式视觉','dsh-art design-image-prompt-engineer','algorithmic-art canvas-design image-enhancer','生成艺术 算法艺术 海报','明确主体、参数和画布尺寸，检查缩放后的清晰度'),
  card('分层动效','dsh-motion engineering-frontend-developer','nano-banana-parallax slack-gif-creator','视差 动效 parallax gif','验证遮挡顺序、静态后备和减少动态效果的偏好'),
  card('证据研究','dsh-research research-synthesist dsh-facts','deep-research research source-driven-development','深度研究 调研 事实核验 文献','独立调查子问题，每条关键主张回查原始出处并保留相反证据'),
  card('研究图表','dsh-diagram engineering-data-visualization-engineer academic-statistician','research-visuals','研究图解 数据可视化 图表','按结论选图，标明样本、口径、单位和不确定性'),
  card('会议行动项','project-management-meeting-notes-specialist specialized-meeting-assistant','meeting-insights-analyzer internal-comms','会议纪要 行动项 会议记录','分开记录讨论、决议和行动项，未指定的负责人及日期留待确认'),
  card('票据整理','finance-invoice-manager dsh-pdf dsh-excel','invoice-organizer','发票 票据 报销','按票号去重，记录原页、金额和疑点，复核总额'),
  card('线索研究','sales-account-strategist','lead-research-assistant','销售线索 潜在客户','核对匹配理由和公开来源，未经许可不联系客户'),
  card('竞品广告','paid-media-creative-strategist','competitive-ads-extractor','竞品广告 广告创意','按受众、诉求和形式对照广告样本，不推断未公开转化率'),
  card('内容研究','marketing-content-creator','content-research-writer writing-beats writing-shape writing-fragments','内容策划 文章写作','分离素材与叙述，核对关键引文及受众行动'),
  card('简历匹配','resume-tailor','tailored-resume-generator','简历 求职','逐条对照岗位要求和真实经历，标明缺少的证明'),
  card('复盘与成长','project-manager-senior personal-growth-mentor','retro developer-growth-analysis','复盘 成长','记录具体事件、影响、下一步实验和复查时间'),
  card('推理优化编排','dsh-inference dsh-gpu','dsh-evoInf-evoInfer hiker-e2e','evoinfer 推理加速 推理优化 sglang vllm','核对只读权重、模型仓、资源预算与冻结用例，缺少条件时止于预检'),
  card('推理引擎适配','dsh-serving','serving-plugin-port','推理插件 推理引擎 模型移植','对照纯原生前向路径，验证插件命中与关闭后的回退'),
  card('算子和整层调优','dsh-kernel dsh-workload dsh-layer dsh-precision','kernel-task-tuning','kernel cuda 算子调优 整层融合 数值精度 workload','使用真实负载与量化参考，冻结前用负对照检验精度门槛'),
  card('推理验收','dsh-benchmark specialized-model-qa','serving-plugin-testing','推理性能 abba baab 推理验收','同卡交错对照纯原生基线，分别报告性能波动与语义质量'),
  card('实验队列与评分','dsh-gpu project-management-experiment-tracker engineering-data-visualization-engineer','hiker-framework gpu_queue step_curve','hiker evokernel gpu队列 gpu 队列','区分自测、提交票据和正式评分，按时间核对资源队列与收益'),
]

/** Local reference names only. An entry says nothing about connected accounts. */
export const applications = apps

/** Find methods for one specialist, ordered by explicit user terms.
 * @param {string} id Specialist ID.
 * @param {string} task User request.
 * @returns {object[]} Relevant methods in preference order.
 */
export function practices(id, task='') {
  const text=task.normalize('NFKC').toLowerCase()
  const all=methods.filter(m=>m.ids.includes(id))
  const hits=all.filter(m=>[m.title,...m.skills,...m.terms].some(term=>includesTerm(text,term)))
  if(hits.length || all.length!==1) return hits
  return all
}

/** Match Latin terms without catching fragments of longer words.
 * @param {string} text Normalized task.
 * @param {string} term Catalog term.
 * @returns {boolean} Whether the term is present.
 */
export function includesTerm(text,term) {
  const word=term.toLowerCase()
  if (!text.includes(word)) return false
  if (!/^[a-z0-9]/.test(word)) return true
  return new RegExp('(?:^|[^a-z0-9])'+word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:[^a-z0-9]|$)').test(text)
}

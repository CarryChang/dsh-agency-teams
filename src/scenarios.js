/** A stage owns the work and the check required before its successor starts. */
function stage(title, check, jobs) {
  return {title,check,jobs}
}
function scenario(id,name,keywords,...steps) {
  const assignments={}
  for (const step of steps) for (const [owner,job] of Object.entries(step.jobs)) {
    assignments[owner]=[assignments[owner],job].filter(Boolean).join('；')
  }
  const goals={
    inference:'从真原生基线到整层融合、插件集成与语义质量验收',
    document:'比对原稿并交付保留修订或原页依据的 Word 与 PDF 文件',
    sheet:'清理来源数据，制作公式可复算的 Excel 工作簿并复核合计',
    slides:'将核心结论做成可编辑的 PPT，逐页检查图表和版面',
  }
  const goal=goals[id] || steps.at(-1).check
  return {id,name,goal,keywords:keywords.split(' '),steps,assignments,ids:Object.keys(assignments)}
}
const files=stage('成品验收','复核最终文件的可读性、关键数字及未验证项',{'dsh-artifact':'重新打开文件，对照原始内容检查异常与版面'})
const capture=stage('冻结负载','负载覆盖真实边界，注入错误的负对照全部被拦截',{'dsh-workload':'从稳态输入建立批量、长度和填充矩阵','dsh-precision':'校准数值噪声并验证负对照后冻结阈值'})
const kernel=stage('算子调优','逐项核对正式评分与正确性，自测和提交回执单列',{'dsh-kernel':'对冻结任务逐项调优，交回候选实现及正式评测记录'})
const baseline=stage('原生基线','关闭插件与模型覆盖，固定同卡测量条件',{'dsh-benchmark':'记录真原生吞吐、延迟、显存及波动'})
const rounds=stage('分段测速','拆分解码、验证、草稿和提交耗时',{'dsh-benchmark':'核对批量与计时区间，确认候选路径命中'})
const acceptance=stage('端到端验收','交付同卡交错对照、语义质量与回退证据',{'dsh-benchmark':'按 ABBA 或 BAAB 配对报告性能和波动','dsh-precision':'核对逐级精度、语义盲评、异常样本与回退结果'})

/** Additional templates with explicit output dependencies. */
export const scenarios=[
  scenario('spec','需求澄清与规格编写','需求澄清 需求梳理 规格编写 需求文档 产品需求 prd spec',
    stage('界定问题','明确受众、目标和歧义',{'design-ux-researcher':'用具体使用场景区分不同需求解释'}),
    stage('规格交付','交付含非目标、成功与失败样例的需求规格',{'product-manager':'把目标转成可观察的验收条件并标注假设'})),
  scenario('tickets','PRD 拆解与工单规划','工单 任务拆解 拆分任务 拆成任务 拆解需求 to-tickets jira',
    stage('确定范围','每个需求都有可验证结果',{'product-manager':'列出用户故事、边界与优先级'}),
    stage('拆解依赖','每张工单对应一个可演示的结果',{'project-manager-senior':'拆分独立交付项，标明责任人与阻塞关系'}),
    stage('检查工单','交付带依赖、负责人和验收标准的工单草稿',{'project-management-jira-workflow-steward':'检查循环依赖和遗漏，只在授权后写入跟踪系统'})),
  scenario('migration','架构重构与兼容迁移','重构 接口迁移 兼容迁移 架构迁移 旧接口 refactor',
    stage('盘点调用方','列出公开入口、持久化数据和兼容要求',{'dsh-trace':'追踪真实读写路径和旧版消费者'}),
    stage('迁移','每批保留回退路径',{'dsh-migration':'固定原行为后按调用链分批迁移'}),
    stage('行为对照','交付新旧行为对照和兼容性结论',{'dsh-verification':'从原入口验证成功、失败及旧数据'})),
  scenario('tdd','测试驱动开发','tdd 测试驱动 红绿重构 先写测试',
    stage('失败样例','测试因目标行为缺失而失败',{'testing-test-automation-engineer':'先执行最小行为用例并解释失败原因'}),
    stage('实现与重构','每次变更后原用例通过',{'dsh-feature-delivery':'实现最小变化，再保持行为重构'}),
    stage('回归','交付红绿测试记录与相邻路径回归结果',{'testing-test-results-analyzer':'核对前后记录，指出未覆盖风险'})),
  scenario('browser','浏览器自动化与回归测试','playwright devtools 浏览器回归 浏览器测试 网页测试 webapp-testing',
    stage('测试设计','列出入口、视口和预期行为',{'testing-test-automation-engineer':'准备可复现的浏览器操作与断言'}),
    stage('真实交互','检查成功、失败和键盘操作',{'testing-evidence-collector':'记录实际界面、控制台异常和复现步骤','testing-accessibility-auditor':'检查焦点顺序和可访问名称'}),
    stage('结果复查','交付浏览器回归结果与可复核的失败证据',{'testing-test-results-analyzer':'分开报告失败、通过及缺环境未测的场景'})),
  scenario('perf','性能诊断与优化','性能优化 变慢 慢查询 性能瓶颈 性能分析 提速',
    stage('基线测量','固定输入和成功口径',{'testing-performance-benchmarker':'测量冷启动、稳定耗时和噪声'}),
    stage('定位与优化','能解释主导耗时与改动关系',{'dsh-trace':'按调用路径定位主导成本','engineering-software-architect':'结合基线评估优化与回退方案'}),
    stage('对照复测','交付相同负载下的性能差异与结果等价证据',{'dsh-verification':'比较优化前后数据，排除跳过必要工作的假提速'})),
  scenario('mcp','MCP 服务开发与验收','mcp mcp-builder 工具协议',
    stage('工具定义','明确读写范围、参数、错误和授权要求',{'engineering-software-architect':'定义工具职责、输入输出和权限'}),
    stage('服务实现','工具能被客户端发现与调用',{'specialized-mcp-builder':'实现注册、资源处理和错误返回'}),
    stage('客户端验收','交付 MCP 服务及工具发现、调用和失败证据',{'testing-api-tester':'使用实际客户端验证有效、无效与未授权请求'})),
  scenario('skill','Skill 创建与效果评测','skill skills skill-creator 技能开发 创建技能 触发率 误触发 技能评测',
    stage('场景定义','明确应触发和不应触发的输入',{'dsh-context':'整理任务上下文和预期交付物'}),
    stage('技能准备','评测任务保留原版，需要开发时才修改',{'dsh-skill':'核对入口、依赖与触发描述，按要求制作候选版本'}),
    stage('效果验证','交付正反例的触发率、误判样本与质量对照',{'dsh-eval':'在同等条件下对照基线，报告分母与未运行项'})),
  scenario('agents','多 Agent 工作流设计','多智能体 多_agent 多agent 多代理 并行分工 并行协作 多人协作 multi-agent pstack-parallel',
    stage('拆分产物','按依赖和独占写入范围分配责任',{'agents-orchestrator':'标明主任务、可并行工作和交接点'}),
    stage('设计流程','说明所需上下文与失败恢复',{'dsh-orchestration':'列出执行依赖与串行替代路径','dsh-context':'为各任务准备最小上下文'}),
    stage('演练','交付可并行分工与失败恢复方案',{'dsh-observability':'用容量不足和部分失败场景检验流程'})),
  scenario('inference','LLM 端到端推理优化','evoinfer 推理优化 推理加速 推理吞吐 端到端推理 sglang vllm',
    stage('环境与范围','无 GPU、权重或工具时止于预检，不宣称已测速',{'dsh-inference':'确定优化范围、只读权重和部署约束','dsh-gpu':'确认 Hiker 租约、资源和预算，不重复启动调优任务'}),
    baseline,capture,kernel,
    stage('整层融合','记录每个已通过算子的继承或替代依据',{'dsh-layer':'基于块级优胜结果调优整层并复测精度'}),
    stage('插件集成','开关默认关闭，验证命中和回退',{'dsh-serving':'在外部插件接入候选，保持上游引擎不变'}),
    rounds,acceptance),
  scenario('kernel','GPU Kernel 专项调优','kernel cuda 算子调优 算子优化 evokernel hiker gpu队列 gpu 队列 整层融合',
    stage('实验预检','确认 GPU、预算、权重与隔离环境，资源不足止于预检',{'dsh-gpu':'检查队列、租约与现有任务，仅分析时只读已有日志'}),
    capture,kernel,
    stage('结果核对','交付正式评分、失败负载和可复现实验记录',{'project-management-experiment-tracker':'对照账本，区分自测、待评分和正式结果'})),
  scenario('inference-qa','推理性能与精度验收','推理性能 推理验收 推理插件 abba baab 推理精度',
    baseline,rounds,acceptance),
  scenario('document','Word 与 PDF 文档处理','word docx pdf 批注 修订 扫描件 ocr',
    stage('整理原稿','确认来源、版本与目标格式',{'specialized-document-generator':'核对输入及需保留的原始内容'}),
    stage('文件处理','保留修订位置、页码及识别疑点',{'dsh-pdf':'按原页提取、核查或生成 PDF','dsh-word':'按要求制作或比对 Word 文档，保留修订记录'}),files),
  scenario('sheet','Excel 数据处理与建模','excel xlsx 电子表格 公式重算 发票 票据',
    stage('数据核对','对齐字段、单位、重复项与缺失值',{'engineering-data-engineer':'核对原始数据及清洗规则'}),
    stage('表格建模','交付保留公式和来源的可复算工作簿',{'dsh-excel':'建立输入、公式和输出，核对合计与异常值'}),files),
  scenario('slides','PPT 商业汇报','ppt pptx 幻灯片 演示文稿 汇报材料 路演稿',
    stage('明确结论','每个论点有证据或明确标记为假设',{'support-executive-summary-generator':'按受众决策问题整理汇报大纲'}),
    stage('制作演示稿','交付可编辑的逐页论证与图表',{'dsh-slides':'按结论和依据制作演示稿，保留图表来源'}),files),
  scenario('report','深度研究与可视化报告','深度研究 研究报告 研究图解 调研报告 竞品调研 deep-research',
    stage('规划研究','列出独立问题与来源标准',{'dsh-research':'按问题、时间范围和证据范围分工'}),
    stage('收集证据','每条主张关联原始出处',{'research-synthesist':'汇总证据表并保留相反观点'}),
    stage('事实核验','标注可信度、矛盾与未核实数字',{'dsh-facts':'回查原文、样本和数字口径'}),
    stage('呈现结论','交付带来源、图解和不确定性说明的研究报告',{'dsh-diagram':'仅为核实的结论制作必要图解','support-executive-summary-generator':'整理核心结论和未决问题'})),
  scenario('automation','跨应用业务自动化','跨应用 同步到 自动化同步 连接应用 rube composio',
    stage('能力核对','确认真实可用工具与连接，缺少条件则只给计划',{'automation-governance-architect':'核对账号范围、授权和数据最小化要求'}),
    stage('操作预览','逐项列出目标、字段、去重规则与预计变化',{'specialized-workflow-architect':'准备操作草稿，仅在授权范围内执行，结果未知时停止重试'}),
    stage('核对结果','交付操作预览或经授权的执行回执与差异清单',{'dsh-verification':'区分预览、已执行、失败及未确认项'})),
  scenario('creative','品牌视觉与交互网页','品牌视觉 交互网页 视差 动效 落地页 生成艺术 算法艺术',
    stage('确定视觉规范','明确受众、素材权利和品牌约束',{'dsh-brand':'提取版面和色彩规范'}),
    stage('设计素材','交付可复用图形与静态后备',{'dsh-art':'提供原创视觉素材及参数','dsh-motion':'定义图层、交互节奏和低动态方案'}),
    stage('实现页面','按素材与规则实现响应式页面',{'engineering-frontend-developer':'实现页面和交互并检查窄屏'}),
    stage('界面验收','交付品牌页面和多视口交互检查结果',{'design-ui-finish-gate-reviewer':'检查视觉一致性、溢出、键盘操作和动态偏好'})),
]

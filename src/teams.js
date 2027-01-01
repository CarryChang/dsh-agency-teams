import { scenarios } from './scenarios.js'

/** Each recipe ties a deliverable to the expert who owns it. */
function recipe(id, name, goal, keywords, assignments) {
  return { id, name, goal, keywords: keywords.split(' '), assignments, ids: Object.keys(assignments) }
}

export const teams = [
  recipe('debug', '故障定位与回归', '追踪首次偏差，修复后按原路径复测', '排查 根因 偶发 修复 复现 bug 重复扣减 回归故障', {
    'dsh-trace': '只读梳理实际调用链和生效配置',
    'dsh-debug': '对照正常与异常输入，定位首次偏差，按请求修复',
    'dsh-verification': '按原入口复测正反例，报告修复前后的差异',
  }),
  recipe('mvp', '产品从零到一', '梳理 MVP 范围，交付可验证的首版原型', 'mvp 原型 从零 新产品 最小可行 创业', {
    'product-manager': '写出一个核心场景、非目标和验收条件',
    'design-ux-researcher': '标出假设、关键路径与验证问题',
    'engineering-rapid-prototyper': '搭建最短可用路径，标注模拟数据',
    'testing-reality-checker': '按验收条件复测并指出上线阻碍',
  }),
  recipe('feature', '全栈功能开发', '从需求和接口到实现与回归测试', '开发 功能 全栈 前端 后端 实现 网站 批量导出 新增功能 跨模块', {
    'product-manager': '拆解用户故事、权限边界和异常场景',
    'engineering-backend-architect': '确定数据结构、接口和兼容策略，负责后端实现',
    'engineering-frontend-developer': '依照接口实现页面、空态和失败恢复',
    'testing-test-automation-engineer': '覆盖成功路径和主要回归风险并记录结果',
  }),
  recipe('review', '代码评审', '按影响排序问题，给出定位与回归建议', '评审 review 审查 pr 合并 diff 代码质量', {
    'engineering-code-reviewer': '按文件与行号说明行为变化、影响和复现条件',
    'engineering-software-architect': '核对接口兼容性和模块职责',
    'testing-test-results-analyzer': '核对现有测试证据，列出未覆盖行为',
  }),
  recipe('launch', 'DSH 插件发布', '核对插件加载、隔离安装与发布说明', 'dsh 插件 发版 发布包 github tgz 版本发布', {
    'engineering-developer-tooling-engineer': '检查清单、Cordis 注册、版本范围和构建产物',
    'dsh-verification': '用实际安装包验证入口可用，卸载后确认入口消失',
    'engineering-devops-automator': '在临时配置验证安装、启动、卸载与回退',
    'engineering-technical-writer': '撰写从下载到首个成功任务的使用说明',
    'testing-evidence-collector': '记录环境、命令、截图与未验证项，核对包内容',
  }),
  recipe('design', '界面体验走查', '找出用户操作中的阻碍，交付改版清单', '界面 设计 ui ux 体验 走查 无障碍', {
    'design-ux-researcher': '复述用户目标，记录操作路径和流失点',
    'design-ui-designer': '给出信息层级、组件状态和窄屏布局',
    'testing-accessibility-auditor': '复核键盘路径、对比度与读屏标签',
  }),
  recipe('incident', '线上故障复盘', '按时间线整理影响、恢复证据与跟进人', '故障 事故 宕机 报错 复盘 排障 超时', {
    'engineering-incident-response-commander': '组织时间线，分开已知事实和原因假设',
    'engineering-sre': '对照变更和服务指标，提出可回退的恢复方案',
    'support-support-responder': '按受影响范围拟定用户说明和下次更新时间',
  }),
  recipe('media', '多平台内容策划', '同一主题适配公众号、小红书与抖音', '小红书 公众号 抖音 运营 自媒体 推文 内容策划 营销', {
    'marketing-content-creator': '统一受众、主题、素材来源和行动建议',
    'marketing-wechat-operator': '交付公众号标题、导语和文章结构',
    'marketing-xiaohongshu-operator': '给出图文选题、封面文案和互动问题',
    'marketing-douyin-strategist': '交付短视频开场和逐镜头提纲',
  }),
  recipe('data', '数据分析', '从指标口径、数据质量到决策建议', '数据 分析 指标 报表 可视化 转化率 留存', {
    'engineering-data-engineer': '核对来源、粒度、去重与缺失值',
    'support-analytics-reporter': '给出可复算的指标、趋势与分群差异',
    'academic-statistician': '检查偏差、不确定性和因果推断边界',
  }),
  recipe('research', '研究与综述', '形成有出处、可追溯的证据表和摘要', '论文 综述 研究 文献 调研 证据', {
    'research-synthesist': '列出研究问题、纳入标准与来源对照表',
    'academic-statistician': '核验样本、方法与结论强度',
    'support-executive-summary-generator': '概括共识、分歧和下一步问题',
  }),
  recipe('strategy', '经营决策', '比较备选方案的价值、投入和退出条件', '决策 商业模式 商业计划 战略 经营 预算 成本', {
    'chief-executive-officer': '明确优先级和机会成本',
    'chief-technology-officer': '估算技术依赖、周期和维护负担',
    'chief-financial-officer': '给出情景预算、假设和敏感因素',
  }),
  recipe('mini', '微信小程序', '设计小程序主路径并核对真机验收项', '小程序 微信小程序 wxss wxml', {
    'product-manager': '明确入口、核心操作和授权时机',
    'engineering-wechat-mini-program-developer': '交付页面结构、状态管理和平台适配',
    'testing-evidence-collector': '区分模拟器结果与真机证据',
  }),
  recipe('iot', '设备联调', '梳理协议、设备状态和端到端验收', 'iot 设备 物联网 固件 上位机 串口 嵌入式', {
    'engineering-iot-solution-architect': '明确通信协议、状态机和异常恢复',
    'engineering-embedded-firmware-engineer': '核对设备侧时序、资源与错误码',
    'engineering-pc-host-engineer': '负责上位机连接状态与诊断信息',
    'testing-embedded-qa-engineer': '设计断连、重试与兼容性测试并注明硬件条件',
  }),
  ...scenarios,
]

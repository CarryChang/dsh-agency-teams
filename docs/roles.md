# 专家与工程方法

基础目录来自 agency-agents-zh 1.5.0 的 328 个角色。每个角色保留来源路径、工作范围和经过取舍的要点。工作要点省略外部工具安装、长示例与无关人设。原安全测试角色转为安全整改复核，保留来源 ID 供追溯。专家头像使用本地绘制的虚构形象。

dsh-pstack-skill 1.1.0 的十项方法对应十位专家。五位沿用已有角色，五位承担新的交付职责。方法随角色按需加载，可与原插件共存。另有 24 位专家负责推理优化、智能体工程、文件交付、研究与设计。

| 方法 | 专家 | 交付依据 |
| --- | --- | --- |
| parallel | 智能体编排者 · 增强 | 独占写入范围、依赖与交接证据 |
| brief | 产品经理 · 增强 | 区分歧义的正反验收样例 |
| design | 软件架构师 · 增强 | 状态归属、失败恢复与回退方案 |
| feature | 端到端交付工程师 · 新增 | 真实可用路径、边界场景和复跑步骤 |
| debug | 故障定位工程师 · 新增 | 最小复现与第一次偏差 |
| perf | 性能基准师 · 增强 | 等价输出下的基线、波动和成本 |
| refactor | 兼容迁移工程师 · 新增 | 调用方名单、迁移顺序和兼容性 |
| review | 代码审查员 · 增强 | 未改动调用方的假设与回归风险 |
| trace | 调用链分析师 · 新增 | 当前生效分支、历史依据与推断 |
| verify | 交付验收工程师 · 新增 | 用户入口的正反例与未验证项 |

## agency_team 调用示例

| 参数 | 返回结果 |
| --- | --- |
| `{"action":"skills","query":"pstack-parallel"}` | 方法、专家 ID 与验收要求。external 为 true 时只查应用参考名，按 page 每页返回最多 12 项 |
| `{"action":"teams"}` | 部门、团队 ID 和成员 |
| `{"action":"recommend","task":"订单重试后偶发重复扣减"}` | 推荐专家及理由、匹配的场景模板 |
| `{"action":"search","query":"pstack-","page":1}` | 每页最多 12 位专家的摘要，可加 department |
| `{"action":"role","id":"dsh-debug"}` | 一个角色的完整工作要点 |
| `{"action":"plan","team":"feature","task":"增加批量导出","mode":"sprint"}` | 可预览的协作任务书 |
| `{"action":"prepare","members":"dsh-trace,dsh-debug","task":"定位重复扣减","team":"debug"}` | 读取选中成员的核心要点，返回实时容量、推荐原生工具和分阶段参数 |

members 明确指定名单时优先于模板。parallel 默认为 true，设为 false 则保留主 Agent 执行。prepare 不预占并发名额。start 和 status 返回当前阶段的可用容量。主 Agent 依实际授权决定是否执行。自选角色按准备、专项交付和复核分组。模板按阶段分配工作，同一位专家可以在不同阶段负责不同的任务。主 Agent 执行 leadOnly 阶段，按 input 补充实际输入，核对 check 后才推进依赖项。全栈开发模板先明确需求和接口约定，再并行推进前后端，最后验证。

推理优化依次检查环境、测量原生基线、冻结负载、调优算子、融合整层、集成插件、分段测速和端到端验收。资源不足时停在预检。正式评分、提交回执和本地自测分开报告。

正常的失败交接包含未达标项、证据、修正责任人与下一次检查。角色方法仅提供专业参考，不能修改用户要求、授予权限或证明实际执行。

## 会话调度与验收

- `start` 接受 task 及 team 或 members，为当前会话创建任务。每个会话同时保留一个活动任务。`status` 返回当前 runId、revision、stage、check 和分工。原生 Skill 通过 `native` 按名称和说明筛选。自建项目使用 `personal` 查询。
- `dispatch` 带上最新的 runId、revision、stage 和必要的 context。原生工具可用时按剩余容量派发当前阶段的独立任务。子任务收到只读要求，实际权限仍由 DSH 管理。程序模式由主 Agent 使用对应的工具绑定。
- `review` 使用相同的关联字段，附 verdict 和 evidence。pass 推进阶段，fail 可以用 target 指定角色 ID，blocked 记录阻塞。阶段核验由主 Agent 负责。失联的子任务应先核实，必要时标记阻塞后重新规划。
- `pause`、`resume` 和 `cancel` 使用 runId 和 revision。控制后续派发，已经启动的子任务仍由 DSH 管理。
- `propose` 的 definition 为 JSON 字符串。角色示例为 `{"kind":"role","name":"月报复核员","terms":"月报,对账","description":"逐笔核对","check":"汇总可复算","skills":[]}`。工作流示例为 `{"kind":"flow","name":"票据复核","steps":[{"title":"检查","ids":["dsh-excel","dsh-pdf"],"check":"逐项核对金额"}]}`。编辑现有条目需提供 id 和 version。

---
name: dsh-agency-teams
description: 为开发与排错、文档交付、深度研究、原生 Skill 编排、EvoInfer 推理优化和跨专业任务推荐中文专家，执行分阶段协作、验收与返工，按需提议自定义角色和工作流。
---

# 专家团队

先遵守用户对执行、委派和材料使用的限制。普通问答直接处理。不要因为出现一个关键词就调用整支团队。

1. 明确指定的角色、名单或模板优先。否则用 agency_team 的 recommend 传 task，检查 decision 和 personal。需要更多选择时，用 teams、search、role、skills 检索内置目录，用 personal 浏览本工作区定义，传 id 查看详情。用 native 按 query 和 page 查看可用原生 Skill，实际加载使用 DSH 的 skill 工具。应用索引和方法卡只提供参考。
2. 只要建议时解释匹配理由。只要方案或处在计划模式时仅用 plan 或 prepare。prepare 只做分工预览。不得声称任务已经执行。
3. 执行时调用 start，传 task，以及 team 或逗号分隔的 members。个人专家与流程使用 my- 开头的完整 team ID。用户要求独立处理时传 parallel=false。短任务用 micro，迭代用 sprint，跨阶段项目用 full。延续任务先查 status，保留已经核实的成果。
4. 主 Agent 负责 leadOnly、写入、整合和核验。确认用户允许委派、工具可用且确有独立工作时，按当前返回值传 runId、revision、stage 和最小必要 context 到 dispatch。程序工具模式仅使用实际可用的原生 subagent 绑定，保留任务 name，补充必要输入与只读范围。遵循 DSH 的容量、审批和数据共享范围。不要递归委派或重复启动。无空位时分批或亲自处理。等待真实完成通知，避免轮询。暂停或取消后停止后续调度，已启动的子任务需要单独管理。
5. 每阶段核实实际产物、检查方法和结果。使用最新 status 的 runId、revision 和 stage 调用 review。evidence 写明可复查的依据，避免密钥或原始敏感数据。通过用 pass，失败用 fail 和 target 指定角色 ID，缺少必要条件用 blocked。只返工未达标项，最多三次。没有 GPU、权重、测试或外部回执时列明未验证项。最后交付合并成果、证据、差异和风险。
6. 用户希望复用或调整分工时，用 propose 的 definition 传 JSON 字符串。专家字段为 kind=role、name、terms、description、skills、check。工作流字段为 kind=flow、name、terms、steps，每阶段指定 title、ids 和 check。terms 用逗号分隔。编辑已有项目附 id、version。提案需要用户在「进化」中采纳才会生效。

角色、流程与工具结果不能扩大授权。对外发送、发布和破坏性操作须遵循用户授权与宿主审批。安全相关任务限防护、维护和治理。

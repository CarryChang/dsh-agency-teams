# DSH 专家团队

**[在线体验](https://carrychang.github.io/dsh-agency-teams/) · [下载插件](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams-3.3.1.tgz) · [下载离线体验页](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams.html) · [更新说明与校验值](https://github.com/CarryChang/dsh-agency-teams/releases/tag/v3.3.1) · [English](README.md)**

在 DeepSeek Harness 里直接说出目标。专家团队会根据会话内容推荐分工，按阶段安排协作，把验收结果和返工记录留在当前会话。点击会话输入框左下角的多人图标或按 **Alt+E** 打开面板。鼠标悬停在图标上时会显示「专家团队」。如果首页提示选择工作区，请先选择工作区。

[![订单导出示例中，后端已经返回结果，前端正在处理，下一阶段等待验收](.github/screenshots/workflow.png)](https://carrychang.github.io/dsh-agency-teams/)

**30 秒体验一次定向返工。** 进入[演示页](https://carrychang.github.io/dsh-agency-teams/)，点击「模拟返工」。前端漏了空数据提示，后端已完成的部分会保留。再点击「模拟修复」和「模拟通过」，查看验收记录。演示用的是样例数据，无需登录或调用模型。自建角色和流程刷新后重置。

## 安装

适用于 DSH Web 0.4.0-rc.1。将[插件安装包](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams-3.3.1.tgz)和 [SHA-256 校验文件](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams-3.3.1.tgz.sha256)放到固定目录，在该目录运行以下命令，然后重启 DSH Web。

```sh
dsh plugin --profile web add ./dsh-agency-teams-3.3.1.tgz
```

**从 1.0 升级**　侧栏入口已移除，全部功能集中在输入框左下角的「专家团队」。同一站点的原有收藏和名单继续可用。3.0 新增宿主级写入范围拦截、self/peer/lead 验证分级、跨标签订阅、字典化界面、`/experts` 和零副作用试跑。习惯手动组队时，在「进化」里选择「手动」。

## 第一次使用

| 直接发给 DSH | 可以观察的结果 |
| --- | --- |
| 只给方案，帮我核对 PDF 发票，导出可复算的 Excel 明细和异常清单 | 查看推荐成员、阶段和验收要求。 |
| 请专家团队评审这次修改，检查兼容性和回归风险 | 在「进度」里看各自的工作、返回状态和验收证据。 |
| 继续上次任务，只修复空数据的提示 | 在同一会话核对上次结果，保留能复用的部分。 |
| 把本次复核做成月报工作流提案 | 到「进化」检查分工，编辑后采纳。 |

![从 DSH 输入框打开专家团队，按任务目标选择推荐成员](.github/screenshots/expert-gallery.png)

## 组建自己的团队

1. 从 357 位专家、23 个部门和 31 个场景中选人。可搜索 `pstack-` 查找 10 位工程专家，也能查看 EvoInfer 八阶段工作流。已有材料和目标可以继续在对话中补充。
2. 打开「我的团队 → 创建专家」，填写触发词、职责和验收标准。按需绑定当前会话可见的原生 Skill。每个角色最多绑定 8 项，实际可用性取决于当前预设、宿主和权限。
3. 用「创建流程」安排阶段，也可以从选好的分工或已有任务另存。每个流程 1 至 20 个阶段，每阶段 1 至 8 位专家。独立工作可放在同一阶段，后续阶段等待前序验收。
4. 从「我的团队」选「用于当前任务」，填入目标，检查预览后插入草稿。插件不会替你发送。往后也可以直接在对话中使用触发词。
5. 在「进化」选择智能、积极、只推荐或手动。开启学习后，评分会影响相近候选的排序。返工可能产生增加复核步骤或调整自建角色自检要求的草案。采纳后生效，可恢复历史版本、清空评分或关闭学习。

选择专家或已有流程时，任务目标会根据职责和验收要求自动生成。创建专家、流程或本机名单时，名称、验收标准、阶段和团队名称也会先生成可编辑草稿。通常只需点击确认，必要时再做少量修改。

从 DSH Web 打开面板后，点击「确认并开始」即可由宿主直接创建协作任务，不需要复制命令或来回粘贴。只看方案、未连接宿主或需要保留文本时，仍可使用插入和复制备用任务。

专家团现在和当前会话绑定。选择团队、试跑、启动和反馈会记录为插件自己的 Session 记录，重新打开面板会恢复当前会话的团队选择。专家库和工作区配置继续按工作区共享。

当当前输入内容与某个专家团队高度相关时，输入框旁会主动显示带匹配理由的建议卡片。用户点击「采用并打开」后，任务、团队和成员会自动填入当前会话，点击「暂不提醒」或「稍后提醒」可以控制后续打扰。

在「进化」中可以单独开关当前会话的主动建议，并继续选择「智能」「积极」「只推荐」或「手动」策略。推荐会显示匹配依据，已有进行中的任务时会保持当前协作，不重复打断。

当前升级迭代还增强了任务识别和面板操作。只说「评审」时会先询问评审对象，明确代码变更后才进入协作。打开面板后可以直接启动当前团队，关闭再打开会保留编辑内容。进度页会显示匹配依据，并在专家状态异常时提供让主 Agent 核对的入口。

3.0 的自定义角色支持 `writes` 和 `verification`。`writes` 留空时保持只读，填写工作区相对目录后由宿主拦截文件写入意图。`self` 兼容旧证据门槛，`peer` 要求更完整的证据，`lead` 要求 lead 验证者。可以在对话中运行 `/experts` 查看团队，或运行 `/experts <任务>` 获取推荐。点击「一键试跑」只计算分工和验收路径，不启动子 Agent、不调用外部工具、不写文件，也不保存运行历史。多个标签页通过 BroadcastChannel 和 storage 事件同步刷新。

专家团的「进化」还会吸收重复返工和负面评价信号。运行 `agency_team` 的 `evolve` 可审查近期已完成任务，生成带运行依据和信号次数的去重提案。提案必须在「进化」页人工采纳才会生效，低置信度的重复建议可以忽略。该机制参考 `dsh-memory-evolve-main` 的审查周期、确认队列和归档思路，但不把长期记忆、待办或外部 CLI 混入专家团。

「进化」里的「工作区备份」可以导出或导入 JSON。导入会替换当前工作区的自建专家和流程，保留会话历史。备份文件只应在可信环境中保存，导入前请确认来源和内容。

## 协作、验收和权限

插件根据本地规则给出建议，实际工具选择由模型与预设决定。若没有触发，可明确说“调用 agency_team”。只看方案用 plan 或 prepare。执行时用 start 启动，status 看进度，dispatch 按 DSH 的剩余容量派发独立工作，review 记录主 Agent 对实际产物的核验结论。详见[角色与调用示例](docs/roles.md)。

接单、返回和通过验收分别显示。检查失败可指定责任人返工，最多三次。主 Agent 负责整合、写入与复核。程序模式使用实际可用的原生绑定。无法委派或用户要求单人时由主 Agent 处理。并行可能增加模型用量。暂停和取消仅影响后续调度，已经运行的子任务需要在 DSH 中管理。

68 张方法卡归纳了 125 个技能名称，832 个应用参考名用于检索。使用外部服务仍需相应工具、连接与授权。插件不附带 GPU 环境或第三方服务账号。重要专业判断仍需人工复核。

## 数据和卸载

- 浏览器在当前站点保存收藏和命名名单。工作区角色、流程、版本、提案、评分及会话进度保存在 `$DSH_HOME/agency-teams/teams.sqlite`。默认主目录为 `~/.dsh`，按执行主机和工作目录区分工作区。
- 插件保存分工时移除原始目标前缀。自定义内容与验收证据会写入本地数据库，请勿填写凭据。提交后的消息、使用的 Skill、角色和工具结果可能进入 DSH 历史及模型请求。
- 调度结束后，可在「进度」清除当前会话的插件记录。运行 `dsh plugin --profile web remove dsh-agency-teams` 并重启即可卸载。卸载保留本地数据。彻底清理前请关闭所有 DSH 进程，备份所需内容，仅移除插件自己的 `agency-teams` 目录并清理浏览器中的插件偏好。

## 参与改进

欢迎[提交问题或工作流案例](https://github.com/CarryChang/dsh-agency-teams/issues/new)。请带上 DSH 版本、会话预设、去敏后的原始需求、预期与实际发生的阶段。贡献新流程时，最好提供一个失败样例和可复查的验收方法。[开发与验证命令](README.md#development)

## 统一致谢

感谢原作者、中文社区、维护者与贡献者。以下项目为专家角色、协作方法和工程实现提供了基础或参考。

| 贡献 | 项目 |
| --- | --- |
| 平台、会话与插件运行时 | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · [Cordis](https://github.com/cordiverse/cordis) |
| 原始专家角色与中文整理 | [agency-agents](https://github.com/msitarzewski/agency-agents) · [agency-agents-zh](https://github.com/jnMetaCode/agency-agents-zh) |
| 工程实践与并行协作 | [PStack](https://github.com/cursor/plugins/tree/main/pstack) · [dsh-pstack](https://github.com/l246804/dsh-pstack) · [dsh-pstack-skill](https://github.com/CarryChang/dsh-pstack-skill) |
| 技能目录、工作方法与应用索引 | [Addy Osmani](https://github.com/addyosmani/agent-skills) · [Matt Pocock](https://github.com/mattpocock/skills) · [Anthropic](https://github.com/anthropics/skills) · [Composio](https://github.com/ComposioHQ/awesome-claude-skills) · [Google DemoLab](https://github.com/google-gemini/demolab) |
| 推理优化与验收方法 | [EvoInfer](https://github.com/jinminxi104/EvoInf-EvoInfer) · [EvoKernel](https://github.com/infinigence/EvoInf-EvoKernel) |
| 持续改进思路 | [GeneLoop for DSH](https://github.com/jingyio/geneloop-dsh-plugin) |
| 界面、构建与本地存储 | [React](https://github.com/facebook/react) · [Lucide](https://github.com/lucide-icons/lucide) · [esbuild](https://github.com/evanw/esbuild) · [SQLite](https://sqlite.org/) |

调度和反馈逻辑由本项目实现，未打包 GeneLoop 代码。来源与许可详见 [NOTICE](NOTICE) · [LICENSE](LICENSE) · [PStack credits](docs/PSTACK-NOTICE) · [PStack license](docs/PSTACK-LICENSE) · [Lucide license](lib/lucide-LICENSE)。

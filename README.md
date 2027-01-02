# DSH Agency Teams · 专家团队

**[中文指南](README.zh-CN.md) · [Try the interactive demo](https://carrychang.github.io/dsh-agency-teams/) · [Install package](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.0.0/dsh-agency-teams-3.0.0.tgz) · [Offline demo](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.0.0/dsh-agency-teams.html) · [Release & checksum](https://github.com/CarryChang/dsh-agency-teams/releases/tag/v3.0.0)**

Turn a request in DeepSeek Harness into a team, a sequence of tasks and a record of what passed review. The plugin works from chat. Open **专家团队** beside the composer when you want to change the plan, watch a handoff or build your own specialists.

在 DSH 对话里说出目标，按需组队、并行协作、逐阶段验收，把好用的分工保存为下次可复用的流程。当前界面和内置角色说明以中文为主。

[![Interactive sample showing backend and frontend tasks with separate return states and stage checks](.github/screenshots/workflow.png)](https://carrychang.github.io/dsh-agency-teams/)

**Try it in 30 seconds.** Open the [demo](https://carrychang.github.io/dsh-agency-teams/) and click **模拟返工**. The backend result stays available while the frontend addresses a missing empty state. Click **模拟修复** and **模拟通过** to finish the sample. The demo works offline, uses sample data and runs no models. Custom definitions in the demo reset on reload.

## Install in DSH Web

Use DeepSeek Harness 0.4.0-rc.1. Download the [tarball](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.0.0/dsh-agency-teams-3.0.0.tgz) and [SHA-256](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.0.0/dsh-agency-teams-3.0.0.tgz.sha256) into a stable directory. Run this command there and restart Web.

```sh
dsh plugin --profile web add ./dsh-agency-teams-3.0.0.tgz
```

**Upgrading from 1.0** · Use the composer button for the full workspace. The sidebar entry has been removed. Existing browser favorites and named rosters stay available on the same origin. Version 3 adds host-enforced write scopes, self/peer/lead verification, cross-tab subscriptions, localized controls, `/experts`, and a no-side-effect trial run. Select **进化 → 手动** for explicit team requests only.

## Start with a conversation

| Try this request | What to look for |
| --- | --- |
| 只给方案，核对 PDF 发票并导出 Excel 异常清单 | Review a proposal before starting work. |
| 请专家团队评审这次修改，检查兼容性和回归风险 | Check concurrent assignments, returned results and review evidence in **进度**. |
| 继续上次任务，只修复空数据的提示 | Revisit the same session and verify earlier results before reusing them. |
| 帮我把这次复核做成月报工作流提案 | Review the draft under **进化**, edit it and adopt it when ready. |

![DSH Web composer dialog and local team recommendation](.github/screenshots/expert-gallery.png)

- **357 specialists across 23 departments.** Start with one of 31 scenarios or pick up to eight roles per stage. Find PStack engineering practices, document workflows and an eight-stage EvoInfer workflow in the [catalog guide](docs/roles.md).
- **Your own workflows.** In **我的团队**, create a role, bind available native Skills, define its acceptance criteria and arrange roles into stages. Edit a saved definition or restore an earlier revision as a new version.
- **Visible handoffs.** The lead checks evidence before advancing. Failed work can return to the responsible role up to three times. Acknowledgment, return and acceptance have separate states. Pause and cancel affect future scheduling. Manage running children in DSH.
- **Local improvements.** Confirmed feedback helps order close matches. Rework can produce a draft with an additional review or a revised personal checklist. The owner approves changes. Turn learning off or clear scores in **进化**.

The current upgrade also makes routing and panel actions easier to understand. A vague request such as “review this” asks whether the target is code or a plan before suggesting a team. After the target is clear, the panel can start the selected team directly, preserves draft input when reopened, shows the routing reason in progress, and offers a handoff to the lead when an expert result needs verification.

Version 3 adds `writes` and `verification` to personal role definitions. Empty `writes` keeps a role read-only. A declared directory is checked by the host for file-write intents. `self` keeps the legacy evidence threshold, `peer` requires a stronger evidence record, and `lead` requires the lead verifier. Use `/experts` to discover teams from chat. **一键试跑** calculates the same assignments and acceptance path without starting a child, calling an external tool, writing a file, or saving run history. Browser tabs subscribe through `BroadcastChannel` with a storage-event fallback.

The **Evolution** tab also absorbs repeated rework and negative feedback into a deduplicated proposal queue. Run `agency_team` with `evolve` to inspect recent completed runs and create proposals with supporting run IDs and signal counts. A workspace owner must adopt a proposal before it changes a workflow. This follows the confirmation-first and repeated-signal principles from `dsh-memory-evolve-main` without importing its long-term memory, todo, or external CLI subsystems.

The **工作区备份** section in **进化** exports and imports JSON. Import replaces custom experts and workflows while keeping session history. Keep backup files in a trusted location and review the source before importing.

## Execution and data

Local rules suggest a route. The model decides which tools to call. Use `agency_team` explicitly if needed. `plan` and `prepare` preview work. `start`, `status`, `dispatch` and `review` coordinate execution. Delegation uses DSH permissions, tool visibility and capacity. Program mode requires available native bindings. The lead can work alone. Child agents may increase model usage. The 68 practice cards reference 125 skill names. The 832 application names are a discovery index. Connections, external implementations, accounts and GPU runtimes require separate setup.

Browser storage holds favorites and named rosters. The host keeps versioned definitions, preferences, proposals, scores and session progress including review evidence in `$DSH_HOME/agency-teams/teams.sqlite` (default `~/.dsh` home). Workspaces are separated by host and directory. Treat evidence as sensitive. The plugin strips the original goal from stored job prompts. Submitted text, Skill content, definitions and tool results can enter DSH session history and model requests. Verify professional decisions with a qualified reviewer.

Clear local session records from **进度** after scheduling ends. Remove the plugin with `dsh plugin --profile web remove dsh-agency-teams` and restart Web. The database and browser preferences persist. To delete all plugin data, close all DSH processes first, back up any needed records, remove the plugin's own `agency-teams` directory and clear the site's plugin preferences.

## Development

Use Node.js ^24.22.3 or >=26.13.1. DSH supplies the runtime peers. The shipped package includes the compiled client.

```sh
npm ci --legacy-peer-deps --ignore-scripts
npm run build
npm test
npm run build:demo
node scripts/bench.mjs
npm run pack:release
npm run test:profile
```

The profile smoke test needs `dsh` on PATH and uses an isolated DSH home. Set `DSH_TEST_MODULES` to the installed DSH node_modules directory to exercise the packaged adapter with Cordis and the real tool schema. Lifecycle tests simulate worker notifications. Local timings exclude models. The [standalone page](docs/index.html) is generated from the same UI and ships separately.

[Report a reproducible issue](https://github.com/CarryChang/dsh-agency-teams/issues/new) with the DSH version, preset, sanitized request, expected outcome and observed stage. Workflow contributions are especially useful with a small example, a failure case and a concrete acceptance check.

## Acknowledgments

Thank you to the maintainers, authors and translators whose work made this project possible.

| Contribution | Projects |
| --- | --- |
| Host, sessions and plugin runtime | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) · [Cordis](https://github.com/cordiverse/cordis) |
| Original specialists and Chinese adaptation | [agency-agents](https://github.com/msitarzewski/agency-agents) · [agency-agents-zh](https://github.com/jnMetaCode/agency-agents-zh) |
| Engineering practices | [PStack](https://github.com/cursor/plugins/tree/main/pstack) · [dsh-pstack](https://github.com/l246804/dsh-pstack) · [dsh-pstack-skill](https://github.com/CarryChang/dsh-pstack-skill) |
| Skill names, workflow references and application index | [Addy Osmani](https://github.com/addyosmani/agent-skills) · [Matt Pocock](https://github.com/mattpocock/skills) · [Anthropic](https://github.com/anthropics/skills) · [Composio](https://github.com/ComposioHQ/awesome-claude-skills) · [Google DemoLab](https://github.com/google-gemini/demolab) |
| Inference engineering references | [EvoInfer](https://github.com/jinminxi104/EvoInf-EvoInfer) · [EvoKernel](https://github.com/infinigence/EvoInf-EvoKernel) |
| Inspiration for iterative improvement | [GeneLoop for DSH](https://github.com/jingyio/geneloop-dsh-plugin) |
| UI, packaging and storage | [React](https://github.com/facebook/react) · [Lucide](https://github.com/lucide-icons/lucide) · [esbuild](https://github.com/evanw/esbuild) · [SQLite](https://sqlite.org/) |

The workflow coordinator and feedback implementation are local. No GeneLoop code is bundled. Source credits and license terms are in [NOTICE](NOTICE) · [LICENSE](LICENSE) · [PStack credits](docs/PSTACK-NOTICE) · [PStack license](docs/PSTACK-LICENSE) · [Lucide license](lib/lucide-LICENSE).

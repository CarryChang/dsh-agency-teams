# DSH Agency Teams

**[Chinese guide](README.zh-CN.md) · [Try the interactive demo](https://carrychang.github.io/dsh-agency-teams/) · [Install package](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams-3.3.1.tgz) · [Offline demo](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams.html) · [Release & checksum](https://github.com/CarryChang/dsh-agency-teams/releases/tag/v3.3.1)**

Turn a request in DeepSeek Harness into a team, a sequence of tasks and a record of what passed review. Click the group icon at the bottom left of the composer or press **Alt+E**. Hover over the icon to see **Expert teams**. If prompted, choose a workspace first.

State a goal in a DSH conversation, assemble a team as needed, collaborate in parallel, review each stage and save useful assignments as reusable workflows. The built-in roles and interface follow the selected locale.

[![Interactive sample showing backend and frontend tasks with separate return states and stage checks](.github/screenshots/workflow.png)](https://carrychang.github.io/dsh-agency-teams/)

**Try it in 30 seconds.** Open the [demo](https://carrychang.github.io/dsh-agency-teams/) and click **Simulate rework**. The backend result stays available while the frontend addresses a missing empty state. Click **Simulate fix** and **Simulate pass** to finish the sample. The demo works offline, uses sample data and runs no models. Custom definitions in the demo reset on reload.

## Install in DSH Web

Use DeepSeek Harness 0.4.0-rc.1. Download the [tarball](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams-3.3.1.tgz) and [SHA-256](https://github.com/CarryChang/dsh-agency-teams/releases/download/v3.3.1/dsh-agency-teams-3.3.1.tgz.sha256) into a stable directory. Run this command there and restart Web.

```sh
dsh plugin --profile web add ./dsh-agency-teams-3.3.1.tgz
```

**Upgrading from 1.0** · Use the composer button for the full workspace. The sidebar entry has been removed. Existing browser favorites and named rosters stay available on the same origin. Version 3 adds host-enforced write scopes, self/peer/lead verification, cross-tab subscriptions, localized controls, `/experts`, and a no-side-effect trial run. Select **Evolution → Manual** for explicit team requests only.

## Start with a conversation

| Try this request | What to look for |
| --- | --- |
| Only prepare a plan, verify PDF invoices and export an Excel exception list | Review a proposal before starting work. |
| Ask the agency team to review this change for compatibility and regression risks | Check concurrent assignments, returned results and review evidence in **Progress**. |
| Continue the previous task and fix only the empty-data message | Revisit the same session and verify earlier results before reusing them. |
| Turn this review into a monthly reporting workflow proposal | Review the draft under **Evolution**, edit it and adopt it when ready. |

![DSH Web composer dialog and local team recommendation](.github/screenshots/expert-gallery.png)

- **357 specialists across 23 departments.** Start with one of 31 scenarios or pick up to eight roles per stage. Find PStack engineering practices, document workflows and an eight-stage EvoInfer workflow in the [catalog guide](docs/roles.md).
- **Your own workflows.** In **My teams**, create a role, bind available native Skills, define its acceptance criteria and arrange roles into stages. Edit a saved definition or restore an earlier revision as a new version.
- **Generated drafts.** Selecting a role or saved workflow fills a task brief from its delivery requirements. Creating a role, workflow or local roster also starts with generated names, acceptance text and stage details. Confirm the draft or make only the changes you need.
- **Direct start.** When the panel is opened from DSH Web, **Confirm and start** creates the run directly through the host. Copying or inserting a chat command remains available as a fallback for planning-only or disconnected contexts.
- **Session-linked workspace.** Team selection, trial runs, starts and feedback are recorded as plugin-owned Session records. Reopening the panel restores the selected team for the current conversation while the workspace library remains shared across sessions.
- **Proactive recommendations.** When the current composer draft strongly matches a team, a session-aware suggestion appears beside the composer with its reason. Accepting it opens a prefilled team workspace, while dismiss and snooze controls prevent repeated interruptions.
- **Recommendation controls.** In **Evolution**, enable or disable proactive suggestions independently from smart, active, recommend-only and manual routing. The card shows its match evidence and respects the current conversation's running task.
- **Visible handoffs.** The lead checks evidence before advancing. Failed work can return to the responsible role up to three times. Acknowledgment, return and acceptance have separate states. Pause and cancel affect future scheduling. Manage running children in DSH.
- **Local improvements.** Confirmed feedback helps order close matches. Rework can produce a draft with an additional review or a revised personal checklist. The owner approves changes. Turn learning off or clear scores in **Evolution**.

The current upgrade also makes routing and panel actions easier to understand. A vague request such as “review this” asks whether the target is code or a plan before suggesting a team. After the target is clear, the panel can start the selected team directly, preserves draft input when reopened, shows the routing reason in progress, and offers a handoff to the lead when an expert result needs verification.

Version 3 adds `writes` and `verification` to personal role definitions. Empty `writes` keeps a role read-only. A declared directory is checked by the host for file-write intents. `self` keeps the legacy evidence threshold, `peer` requires a stronger evidence record, and `lead` requires the lead verifier. Use `/experts` to discover teams from chat. **Run trial** calculates the same assignments and acceptance path without starting a child, calling an external tool, writing a file, or saving run history. Browser tabs subscribe through `BroadcastChannel` with a storage-event fallback.

The **Evolution** tab also absorbs repeated rework and negative feedback into a deduplicated proposal queue. Run `agency_team` with `evolve` to inspect recent completed runs and create proposals with supporting run IDs and signal counts. A workspace owner must adopt a proposal before it changes a workflow. This follows the confirmation-first and repeated-signal principles from `dsh-memory-evolve-main` without importing its long-term memory, todo, or external CLI subsystems.

The **Workspace backup** section in **Evolution** exports and imports JSON. Import replaces custom experts and workflows while keeping session history. Keep backup files in a trusted location and review the source before importing.

## Execution and data

Local rules suggest a route. The model decides which tools to call. Use `agency_team` explicitly if needed. `plan` and `prepare` preview work. `start`, `status`, `dispatch` and `review` coordinate execution. Delegation uses DSH permissions, tool visibility and capacity. Program mode requires available native bindings. The lead can work alone. Child agents may increase model usage. The 68 practice cards reference 125 skill names. The 832 application names are a discovery index. Connections, external implementations, accounts and GPU runtimes require separate setup.

Browser storage holds favorites and named rosters. The host keeps versioned definitions, preferences, proposals, scores and session progress including review evidence in `$DSH_HOME/agency-teams/teams.sqlite` (default `~/.dsh` home). Workspaces are separated by host and directory. Treat evidence as sensitive. The plugin strips the original goal from stored job prompts. Submitted text, Skill content, definitions and tool results can enter DSH session history and model requests. Verify professional decisions with a qualified reviewer.

Clear local session records from **Progress** after scheduling ends. Remove the plugin with `dsh plugin --profile web remove dsh-agency-teams` and restart Web. The database and browser preferences persist. To delete all plugin data, close all DSH processes first, back up any needed records, remove the plugin's own `agency-teams` directory and clear the site's plugin preferences.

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

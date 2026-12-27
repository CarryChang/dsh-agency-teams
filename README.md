# DSH Agency Teams

[简体中文](README.zh-CN.md) · [Download v1.0.0](https://github.com/CarryChang/dsh-agency-teams/releases/download/v1.0.0/dsh-agency-teams-1.0.0.tgz) · [Release and checksum](https://github.com/CarryChang/dsh-agency-teams/releases/tag/v1.0.0) · [Role mapping](docs/roles.md)

Explore **333 Chinese specialist profiles across 22 departments**, build a custom roster or start with one of 13 team recipes. The DSH Web panel includes illustrated role cards, task-based recommendations, favorites, reusable teams and a preview of work in dependency order.

![The expert gallery recommends three specialists to investigate duplicate deductions after an order retry.](.github/screenshots/expert-gallery.png)

Try the [offline gallery](https://github.com/CarryChang/dsh-agency-teams/releases/download/v1.0.0/dsh-agency-teams.html) shown in these screenshots. Open the downloaded HTML file locally to explore roles and copy a task brief. Agent execution happens in DSH.

## Install

Use DSH Web 0.4.0-rc.1. Keep the downloaded tarball in a stable directory and run the command there.

```sh
dsh plugin --profile web add ./dsh-agency-teams-1.0.0.tgz
```

Restart DSH Web and start a conversation. Open **Expert teams** in the sidebar to browse the Chinese gallery, or use **专家团队** by the composer. Try “给订单系统增加批量导出功能，补回归测试”. Choose the suggested team, review the stages and click **插入会话草稿**. Edit and send the draft yourself. The sidebar also supports copying a task brief.

You can also ask “Use dsh-agency-teams to review this change for regressions. Check unchanged callers and provide evidence. Do not edit files.” Availability of the native skill depends on the active preset. Explicitly name the agency_team tool if needed.

## Find specialists and preview the work

Search for `pstack-` in **专家库** to see all nine engineering specialists. Select the star to save a favorite or **加入团队** to add a member.

![Dark theme showing nine PStack profiles and two starred specialists.](.github/screenshots/expert-library.png)

Choose **全栈功能开发** for a batch export feature. The proposed sequence starts with requirements, runs backend and frontend work in parallel, then hands the result to test automation.

![The full-stack recipe selects four specialists and groups their work into three stages with multi-agent collaboration enabled.](.github/screenshots/team-stages.png)

## What runs

The Web client matches keywords locally. It stores favorites and named rosters in local browser storage. The host loads one coordinating skill and a compact catalog. Specialist instructions remain in separate files until requested. No extra API key, PStack installation or external avatar service is required.

Multi-agent collaboration is on by default for teams. The lead uses available DSH delegation tools subject to per-session scope, approvals and capacity. Calling prepare returns suggested jobs and does not itself start a worker. The lead handles single-role requests, disabled delegation or unavailable capacity. Model choices and actual tool calls depend on the host. Delegation may increase usage. The host may retain drafts, messages and tool results and send submitted context to model providers.

Remove with `dsh plugin --profile web remove dsh-agency-teams` and restart Web. Saved browser preferences remain.

## Development

Use Node.js ^24.22.3 or >=26.13.1. The DSH installation provides the tool peer. The release includes the compiled Web module. No build step runs at installation.

```sh
npm ci --legacy-peer-deps --ignore-scripts
npm run build
npm test
npm run pack:release
npm run test:profile
```

The profile test requires dsh on PATH and uses a disposable DSH_HOME. Set DSH_TEST_MODULES to the installed DSH node_modules directory to additionally test the packaged host adapter with the actual tool schema. The adapter test uses simulated registration and caller contexts. It makes no model calls. The local development overlay is [local.patch.yml](local.patch.yml) for a source workspace with the host peer available. Use [cordis.patch.yml](cordis.patch.yml) for the packaged plugin.

The agency_team tool supports teams, recommend, search, role, plan and prepare. See [the tool reference](docs/roles.md). Source and adaptations are MIT licensed. See [LICENSE](LICENSE), [NOTICE](NOTICE), [PStack attribution](docs/PSTACK-NOTICE) and [Lucide license](lib/lucide-LICENSE).

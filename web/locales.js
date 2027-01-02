const zh = {
  title: '专家团队', running: '进行中', paused: '已暂停', cancelled: '已取消', completed: '已验收', blocked: '受阻',
  pending: '待处理', submitted: '已派发', returned: '已返回', unknown: '需核实', failed: '未成功', retained: '已保留', accepted: '已验收',
  trial: '一键试跑', trialDone: '试跑完成', trialDescription: '仅验证分工和验收路径，未启动子 Agent、外部工具或工作区写入。',
  start: '确认并开始', copy: '复制备用任务', insert: '插入会话草稿', cancel: '取消后续阶段', pause: '暂停派发', resume: '恢复派发',
  directHint: '已连接 DSH，确认后直接开始，无需复制。',
  sessionLinked: '当前会话已连接',
  recommendTitle: '发现适合当前任务的专家团队', recommendAccept: '采用并打开', recommendSnooze: '稍后提醒', recommendDismiss: '暂不提醒', recommendAccepted: '已填充推荐内容，可确认或少量修改。',
  hall: '大厅', live: '进度', roles: '专家库', skills: '技能库', teams: '场景', mine: '我的团队', learn: '进化',
  task: '任务目标', parallel: '多 Agent 协作', preview: '预览分工与交付要求', clear: '清空成员',
  noConversation: '从一句话开始协作', sample: '插入示例任务', feedback: '这次分工合适吗？',
  workspaceExperts: '工作区专家与流程', createExpert: '创建专家', createFlow: '创建流程', abandon: '放弃编辑',
  evolve: '审查近期返工并生成改进建议', signal: '信号',
}
const en = {
  title: 'Expert teams', running: 'Running', paused: 'Paused', cancelled: 'Cancelled', completed: 'Accepted', blocked: 'Blocked',
  pending: 'Pending', submitted: 'Dispatched', returned: 'Returned', unknown: 'Needs review', failed: 'Failed', retained: 'Retained', accepted: 'Accepted',
  trial: 'Trial run', trialDone: 'Trial run complete', trialDescription: 'Assignments and acceptance paths were checked without starting agents, external tools, or workspace writes.',
  start: 'Confirm and start', copy: 'Copy as fallback', insert: 'Insert into conversation', cancel: 'Cancel later stages', pause: 'Pause dispatch', resume: 'Resume dispatch',
  directHint: 'Connected to DSH. Confirm to start directly without copying.',
  sessionLinked: 'Current session connected',
  recommendTitle: 'A team fits this task', recommendAccept: 'Use and open', recommendSnooze: 'Remind me later', recommendDismiss: 'Dismiss', recommendAccepted: 'The recommendation is filled in. Confirm or make small edits.',
  hall: 'Hall', live: 'Progress', roles: 'Experts', skills: 'Skills', teams: 'Scenes', mine: 'My teams', learn: 'Evolution',
  task: 'Task goal', parallel: 'Multi-agent collaboration', preview: 'Preview assignments and delivery requirements', clear: 'Clear members',
  noConversation: 'Start collaboration with one sentence', sample: 'Insert sample task', feedback: 'Was this assignment useful?',
  workspaceExperts: 'Workspace experts and workflows', createExpert: 'Create expert', createFlow: 'Create workflow', abandon: 'Discard edits',
  evolve: 'Review recent rework and generate improvement proposals', signal: 'signals',
}
const fallback = Object.fromEntries(Object.entries(en))
export { zh, en, fallback }

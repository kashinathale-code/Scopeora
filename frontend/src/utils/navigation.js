export const NAV_ITEMS = [
  {
    path: '/',
    label: 'Overview Dashboard',
    shortLabel: 'Overview',
    subtitle: 'Workspace health, active projects, and clarification readiness',
    icon: 'LayoutDashboard',
    phase: 'Live',
  },
  {
    path: '/projects/new',
    label: 'Create New Project',
    shortLabel: 'New Project',
    subtitle: 'Capture raw client threads and initial developer assumptions',
    icon: 'FolderPlus',
    phase: 'Live',
  },
  {
    path: '/analysis',
    label: 'Requirements Analysis',
    shortLabel: 'Requirements',
    subtitle: 'Confirmed, unclear, and missing requirements with source quotes',
    icon: 'FileSearch',
    phase: 'Live',
  },
  {
    path: '/questions',
    label: 'Clarification Questions',
    shortLabel: 'Questions',
    subtitle: 'Prioritized questions targeting high-cost ambiguity',
    icon: 'MessageSquareQuestion',
    phase: 'Live',
  },
  {
    path: '/roadmap',
    label: 'Clarification Roadmap',
    shortLabel: 'Roadmap',
    subtitle: 'Sequenced outreach stages before development kickoff',
    icon: 'GitBranch',
    phase: 'Live',
  },
  {
    path: '/risk',
    label: 'Risk Analysis Dashboard',
    shortLabel: 'Risk Analysis',
    subtitle: 'Deterministic rework exposure, ranking, and Hours-at-Risk meter',
    icon: 'ShieldAlert',
    phase: 'Live',
  },
  {
    path: '/mismatch',
    label: 'Mismatch Map',
    shortLabel: 'Mismatch Map',
    subtitle: 'Conflicts between developer assumptions and client answers',
    icon: 'AlertTriangle',
    phase: 'Live',
  },
  {
    path: '/brief',
    label: 'Final Project Brief',
    shortLabel: 'Project Brief',
    subtitle: 'Verified scope summary and pre-development sign-off checklist',
    icon: 'ClipboardCheck',
    phase: 'Live',
  },
]

export function getRouteMeta(pathname) {
  return NAV_ITEMS.find((item) => item.path === pathname) || NAV_ITEMS[0]
}

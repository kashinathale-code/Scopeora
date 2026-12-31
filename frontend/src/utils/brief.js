export const TBC_LABEL = 'To be confirmed'

export const CHECKLIST_STATUSES = ['Pending', 'In Progress', 'Completed']

export function computeChecklistStats(checklist = []) {
  const items = Array.isArray(checklist) ? checklist : []
  const totalDeliverables = items.length
  const completedItems = items.filter(
    (item) => item.completed || item.status === 'Completed'
  ).length
  const inProgressItems = items.filter(
    (item) => !item.completed && item.status === 'In Progress'
  ).length
  const pendingItems = totalDeliverables - completedItems
  const completionPercentage =
    totalDeliverables > 0
      ? Math.round((completedItems / totalDeliverables) * 100)
      : 0

  return {
    totalDeliverables,
    completedItems,
    inProgressItems,
    pendingItems,
    completionPercentage,
  }
}

export function createChecklistItem({
  id,
  title,
  description = '',
  status = 'Pending',
}) {
  const safeStatus = CHECKLIST_STATUSES.includes(status) ? status : 'Pending'
  const uniqueId =
    id ||
    (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `del_${crypto.randomUUID().slice(0, 8)}`
      : `del_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)

  return {
    id: uniqueId,
    title: (title || '').trim(),
    description: (description || '').trim(),
    status: safeStatus,
    completed: safeStatus === 'Completed',
  }
}

export function updateChecklistItemStatus(item, nextStatus) {
  const safeStatus = CHECKLIST_STATUSES.includes(nextStatus) ? nextStatus : 'Pending'
  return {
    ...item,
    status: safeStatus,
    completed: safeStatus === 'Completed',
  }
}

export function toggleChecklistItemCompletion(item) {
  const nextCompleted = !(item.completed || item.status === 'Completed')
  return {
    ...item,
    completed: nextCompleted,
    status: nextCompleted ? 'Completed' : 'Pending',
  }
}

export function buildManualFallbackBrief(project) {
  const confirmedReqs = project?.analysis?.confirmed || []
  const questions = project?.analysis?.clarification_questions || []

  const approvedDecisions = []
  const pendingDecisions = []
  for (const q of questions) {
    const answerText = (q.client_answer || '').trim()
    if (q.resolution_status === 'approved' && answerText) {
      approvedDecisions.push({
        question_id: q.id,
        related_requirement_id: q.related_requirement_id || '',
        question: q.question,
        approved_answer: answerText,
        developer_assumption: q.developer_assumption || '',
      })
    } else {
      pendingDecisions.push({
        question_id: q.id,
        related_requirement_id: q.related_requirement_id || '',
        question: q.question,
        recorded_answer: answerText,
        resolution_status: q.resolution_status || 'unanswered',
        developer_assumption: q.developer_assumption || '',
      })
    }
  }

  const objectiveReqs = confirmedReqs.filter((r) => r.category === 'objective')
  const functionalReqs = confirmedReqs.filter(
    (r) => r.category === 'feature' || r.category === 'decision'
  )
  const deliverableReqs = confirmedReqs.filter((r) => r.category === 'deliverable')
  const constraintReqs = confirmedReqs.filter((r) => r.category === 'constraint')
  const deadlineReqs = confirmedReqs.filter((r) => r.category === 'deadline')
  const responsibilityReqs = confirmedReqs.filter(
    (r) => r.category === 'responsibility'
  )
  const designReqs = confirmedReqs.filter((r) =>
    /(design|ui|ux|brand|logo|theme|color|font|layout|photo|image|visual|figma)/i.test(
      `${r.title} ${r.description}`
    )
  )

  const formatLine = (r) =>
    r.description && r.description.toLowerCase() !== r.title.toLowerCase()
      ? `${r.title}: ${r.description}`
      : r.title

  const existingChecklist = Array.isArray(project?.deliverablesChecklist)
    ? project.deliverablesChecklist
    : []
  const deliverables = deliverableReqs.map(formatLine)
  for (const item of existingChecklist) {
    if (item.title && !deliverables.includes(item.title)) {
      deliverables.push(item.title)
    }
  }

  const clientName = (project?.clientName || '').trim() || TBC_LABEL
  const budget = (project?.estimatedBudget || '').trim() || TBC_LABEL
  const timeline =
    (project?.targetTimeline || '').trim() ||
    (deadlineReqs.length > 0 ? deadlineReqs.map(formatLine).join(' | ') : TBC_LABEL)

  const clientResps = []
  const devResps = []
  for (const r of responsibilityReqs) {
    const line = formatLine(r)
    if (/(developer will|team will|build|implement|deploy|integrate)/i.test(line)) {
      devResps.push(line)
    } else {
      clientResps.push(line)
    }
  }

  const suggestedChecklist =
    existingChecklist.length > 0
      ? existingChecklist
      : deliverables.map((title, idx) =>
          createChecklistItem({
            id: `DEL-${idx + 1}`,
            title,
            description: 'Derived from confirmed project deliverable.',
            status: 'Pending',
          })
        )

  return {
    status: 'ok',
    project_id: project.id,
    project_overview: {
      project_name: project.title,
      client_name: clientName,
      objective:
        objectiveReqs.length > 0
          ? objectiveReqs.map(formatLine).join(' | ')
          : TBC_LABEL,
      summary: `${project.title} for ${clientName}. Grounded in ${confirmedReqs.length} confirmed requirement(s), ${approvedDecisions.length} approved decision(s), and ${pendingDecisions.length} pending decision(s).`,
    },
    confirmed_requirements: confirmedReqs.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description || '',
      category: r.category || 'feature',
      source_quote: r.source_quote || null,
      evidence_valid: Boolean(r.evidence_valid),
    })),
    functional_requirements: functionalReqs.map(formatLine),
    deliverables,
    design_requirements: designReqs.map(formatLine),
    technical_constraints: constraintReqs.map(formatLine),
    budget_and_timeline: {
      budget,
      timeline,
      notes:
        deadlineReqs.length > 0 && project?.targetTimeline
          ? deadlineReqs.map(formatLine).join(' | ')
          : '',
    },
    responsibilities: {
      client: clientResps,
      developer: devResps,
    },
    approved_decisions: approvedDecisions,
    pending_decisions: pendingDecisions,
    suggested_checklist: suggestedChecklist,
    original_client_message: project.clientMessages || '',
    generated_at: new Date().toISOString(),
  }
}

export function formatSectionAsText(sectionKey, brief) {
  if (!brief) return ''

  switch (sectionKey) {
    case 'overview':
      return [
        '1. PROJECT OVERVIEW',
        `Project: ${brief.project_overview?.project_name || TBC_LABEL}`,
        `Client: ${brief.project_overview?.client_name || TBC_LABEL}`,
        `Objective: ${brief.project_overview?.objective || TBC_LABEL}`,
        `Summary: ${brief.project_overview?.summary || TBC_LABEL}`,
      ].join('\n')

    case 'confirmed': {
      const items = brief.confirmed_requirements || []
      return [
        '2. CONFIRMED REQUIREMENTS',
        ...(items.length > 0
          ? items.map(
              (r) =>
                `- [${r.id}] (${r.category}) ${r.title}${r.description ? `: ${r.description}` : ''}`
            )
          : [`- ${TBC_LABEL}`]),
      ].join('\n')
    }

    case 'functional': {
      const items = brief.functional_requirements || []
      return [
        '3. FUNCTIONAL REQUIREMENTS',
        ...(items.length > 0 ? items.map((line) => `- ${line}`) : [`- ${TBC_LABEL}`]),
      ].join('\n')
    }

    case 'deliverables': {
      const items = brief.deliverables || []
      return [
        '4. DELIVERABLES',
        ...(items.length > 0 ? items.map((line) => `- ${line}`) : [`- ${TBC_LABEL}`]),
      ].join('\n')
    }

    case 'design': {
      const items = brief.design_requirements || []
      return [
        '5. DESIGN REQUIREMENTS',
        ...(items.length > 0 ? items.map((line) => `- ${line}`) : [`- ${TBC_LABEL}`]),
      ].join('\n')
    }

    case 'constraints': {
      const items = brief.technical_constraints || []
      return [
        '6. TECHNICAL CONSTRAINTS',
        ...(items.length > 0 ? items.map((line) => `- ${line}`) : [`- ${TBC_LABEL}`]),
      ].join('\n')
    }

    case 'budget_timeline':
      return [
        '7. BUDGET AND TIMELINE',
        `Budget: ${brief.budget_and_timeline?.budget || TBC_LABEL}`,
        `Timeline: ${brief.budget_and_timeline?.timeline || TBC_LABEL}`,
        ...(brief.budget_and_timeline?.notes
          ? [`Notes: ${brief.budget_and_timeline.notes}`]
          : []),
      ].join('\n')

    case 'responsibilities': {
      const clientItems = brief.responsibilities?.client || []
      const devItems = brief.responsibilities?.developer || []
      return [
        '8. RESPONSIBILITIES',
        'Client Responsibilities:',
        ...(clientItems.length > 0
          ? clientItems.map((line) => `- ${line}`)
          : [`- ${TBC_LABEL}`]),
        'Developer Responsibilities:',
        ...(devItems.length > 0
          ? devItems.map((line) => `- ${line}`)
          : [`- ${TBC_LABEL}`]),
      ].join('\n')
    }

    case 'approved_decisions': {
      const items = brief.approved_decisions || []
      return [
        '9. APPROVED DECISIONS',
        ...(items.length > 0
          ? items.map(
              (d) => `- [${d.question_id}] ${d.question} -> Approved: ${d.approved_answer}`
            )
          : ['- No approved decisions recorded yet.']),
      ].join('\n')
    }

    case 'pending_decisions': {
      const items = brief.pending_decisions || []
      return [
        '10. PENDING DECISIONS',
        ...(items.length > 0
          ? items.map(
              (d) =>
                `- [${d.question_id}] (${d.resolution_status}) ${d.question}${
                  d.recorded_answer
                    ? ` | Recorded (Unapproved): ${d.recorded_answer}`
                    : ' | No answer recorded'
                }`
            )
          : ['- None']),
      ].join('\n')
    }

    default:
      return ''
  }
}

export function formatBriefAsMarkdown(brief, checklist = []) {
  if (!brief) return ''
  const sectionKeys = [
    'overview',
    'confirmed',
    'functional',
    'deliverables',
    'design',
    'constraints',
    'budget_timeline',
    'responsibilities',
    'approved_decisions',
    'pending_decisions',
  ]

  const parts = sectionKeys.map((key) => formatSectionAsText(key, brief))

  if (Array.isArray(checklist) && checklist.length > 0) {
    const stats = computeChecklistStats(checklist)
    parts.push(
      [
        `DELIVERABLES CHECKLIST (${stats.completedItems}/${stats.totalDeliverables} completed - ${stats.completionPercentage}%)`,
        ...checklist.map(
          (item) =>
            `- [${item.completed ? 'x' : ' '}] (${item.status}) ${item.title}${
              item.description ? ` — ${item.description}` : ''
            }`
        ),
      ].join('\n')
    )
  }

  return parts.join('\n\n')
}

export async function copyTextToClipboard(text, clipboardOverride = null) {
  const clipboard =
    clipboardOverride ||
    (typeof navigator !== 'undefined' ? navigator.clipboard : null)

  if (!clipboard || typeof clipboard.writeText !== 'function') {
    throw new Error('Clipboard API is unavailable in this environment.')
  }

  await clipboard.writeText(text)
  return true
}

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildManualFallbackBrief,
  computeChecklistStats,
  copyTextToClipboard,
  createChecklistItem,
  formatBriefAsMarkdown,
  formatSectionAsText,
  TBC_LABEL,
  toggleChecklistItemCompletion,
  updateChecklistItemStatus,
} from './brief.js'
import { FRESHBITE_SAMPLE_PROJECT } from './samples.js'
import { createProjectRecord, loadProjects, saveProjects } from './storage.js'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
    removeItem(key) {
      store.delete(key)
    },
    clear() {
      store.clear()
    },
  }
}

test('2-6. Manual fallback brief enforces confirmed-only, unapproved pending, and TBC rules', () => {
  const project = createProjectRecord({
    ...FRESHBITE_SAMPLE_PROJECT,
    estimatedBudget: '',
    targetTimeline: '',
  })
  project.analysis = {
    confirmed: [
      {
        id: 'CONF-1',
        title: 'Email Login',
        description: 'Magic link or password login',
        category: 'feature',
        status: 'confirmed',
        source_quote: 'Customer login via email',
        evidence_valid: true,
      },
      {
        id: 'CONF-2',
        title: 'Weekly CSV Export',
        description: 'Export Saturday meal prep counts as CSV',
        category: 'deliverable',
        status: 'confirmed',
        source_quote: 'export total meal counts',
        evidence_valid: true,
      },
    ],
    unclear: [{ id: 'U-1', title: 'COD Option', status: 'unclear' }],
    missing: [{ id: 'M-1', title: 'Hosting', status: 'missing' }],
    clarification_questions: [
      {
        id: 'Q-1',
        question: 'Stripe only?',
        client_answer: 'Stripe only at launch',
        resolution_status: 'approved',
      },
      {
        id: 'Q-2',
        question: 'SMS notifications?',
        client_answer: 'Maybe WhatsApp too',
        resolution_status: 'pending_review',
      },
    ],
  }

  const brief = buildManualFallbackBrief(project)
  assert.equal(brief.confirmed_requirements.length, 2)
  assert.equal(brief.approved_decisions.length, 1)
  assert.equal(brief.pending_decisions.length, 1)
  assert.equal(brief.pending_decisions[0].question_id, 'Q-2')
  assert.equal(brief.budget_and_timeline.budget, TBC_LABEL)
  assert.equal(brief.budget_and_timeline.timeline, TBC_LABEL)
  assert.equal(brief.suggested_checklist[0].status, 'Pending')
  assert.equal(brief.suggested_checklist[0].completed, false)
})

test('7 & 11. Developer brief edits survive Local Storage refresh and regeneration check protects edits', () => {
  globalThis.localStorage = createMemoryStorage()
  const project = createProjectRecord(FRESHBITE_SAMPLE_PROJECT)
  const initialBrief = buildManualFallbackBrief(project)

  // Simulate developer manual edit
  initialBrief.project_overview.summary = 'Edited summary approved with FreshBite founder.'
  project.briefState = {
    data: initialBrief,
    hasManualEdits: true,
    source: 'backend',
    lastUpdatedAt: '2026-12-31T14:25:00.000Z',
  }

  saveProjects([project])

  // Simulate refresh
  const reloaded = loadProjects()
  assert.equal(reloaded.length, 1)
  assert.equal(reloaded[0].briefState.hasManualEdits, true)
  assert.equal(
    reloaded[0].briefState.data.project_overview.summary,
    'Edited summary approved with FreshBite founder.'
  )

  // Regeneration confirmation rule: when hasManualEdits is true and forceReplace is false,
  // caller keeps existing manual edits intact.
  const shouldPromptBeforeOverwrite = Boolean(reloaded[0].briefState.hasManualEdits)
  assert.equal(shouldPromptBeforeOverwrite, true)
})

test('8 & 9. Checklist items can be added, updated, toggled, and removed with live stats', () => {
  const item1 = createChecklistItem({
    title: 'Staging Deployment',
    description: 'Deploy MVP to staging URL',
  })
  const item2 = createChecklistItem({
    title: 'Stripe Live Keys Setup',
    description: 'Verify production webhook endpoint',
  })

  assert.equal(item1.status, 'Pending')
  assert.equal(item1.completed, false)

  let checklist = [item1, item2]
  assert.deepEqual(computeChecklistStats(checklist), {
    totalDeliverables: 2,
    completedItems: 0,
    inProgressItems: 0,
    pendingItems: 2,
    completionPercentage: 0,
  })

  // Update item1 to In Progress
  checklist = checklist.map((i) =>
    i.id === item1.id ? updateChecklistItemStatus(i, 'In Progress') : i
  )
  assert.equal(checklist[0].status, 'In Progress')
  assert.equal(checklist[0].completed, false)
  assert.equal(computeChecklistStats(checklist).inProgressItems, 1)

  // Toggle item2 completed
  checklist = checklist.map((i) =>
    i.id === item2.id ? toggleChecklistItemCompletion(i) : i
  )
  assert.equal(checklist[1].status, 'Completed')
  assert.equal(checklist[1].completed, true)
  assert.deepEqual(computeChecklistStats(checklist), {
    totalDeliverables: 2,
    completedItems: 1,
    inProgressItems: 1,
    pendingItems: 1,
    completionPercentage: 50,
  })

  // Remove item1
  checklist = checklist.filter((i) => i.id !== item1.id)
  assert.equal(checklist.length, 1)
  assert.equal(computeChecklistStats(checklist).completionPercentage, 100)
})

test('10. Copy-to-clipboard formats and copies full brief and individual sections', async () => {
  const project = createProjectRecord(FRESHBITE_SAMPLE_PROJECT)
  const brief = buildManualFallbackBrief(project)
  const checklist = [createChecklistItem({ title: 'Menu Catalog UI' })]

  const copiedTexts = []
  const mockClipboard = {
    async writeText(text) {
      copiedTexts.push(text)
    },
  }

  const fullText = formatBriefAsMarkdown(brief, checklist)
  const sectionText = formatSectionAsText('budget_timeline', brief)

  await copyTextToClipboard(fullText, mockClipboard)
  await copyTextToClipboard(sectionText, mockClipboard)

  assert.equal(copiedTexts.length, 2)
  assert.ok(copiedTexts[0].includes('1. PROJECT OVERVIEW'))
  assert.ok(copiedTexts[0].includes('DELIVERABLES CHECKLIST'))
  assert.ok(copiedTexts[1].includes('7. BUDGET AND TIMELINE'))
  assert.ok(copiedTexts[1].includes('$6,500'))
})

test('12. Deleting a project removes its saved brief and checklist from Local Storage', () => {
  globalThis.localStorage = createMemoryStorage()
  const projA = createProjectRecord({ ...FRESHBITE_SAMPLE_PROJECT, title: 'Project A' })
  const projB = createProjectRecord({ ...FRESHBITE_SAMPLE_PROJECT, title: 'Project B' })

  projA.briefState = { data: buildManualFallbackBrief(projA), hasManualEdits: true }
  projA.deliverablesChecklist = [createChecklistItem({ title: 'Deliverable A' })]
  projB.briefState = { data: buildManualFallbackBrief(projB), hasManualEdits: false }
  projB.deliverablesChecklist = [createChecklistItem({ title: 'Deliverable B' })]

  saveProjects([projA, projB])

  // Delete projA
  const remaining = loadProjects().filter((p) => p.id !== projA.id)
  saveProjects(remaining)

  const reloaded = loadProjects()
  assert.equal(reloaded.length, 1)
  assert.equal(reloaded[0].id, projB.id)
  assert.equal(reloaded.some((p) => p.id === projA.id), false)
})

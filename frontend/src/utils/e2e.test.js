import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildManualFallbackBrief,
  computeChecklistStats,
  copyTextToClipboard,
  createChecklistItem,
  formatBriefAsMarkdown,
  toggleChecklistItemCompletion,
} from './brief.js'
import {
  buildMismatchComparisons,
  MISMATCH_STATUS,
  summarizeMismatchComparisons,
} from './mismatch.js'
import { FRESHBITE_SAMPLE_PROJECT } from './samples.js'
import { createProjectRecord, loadProjects, saveProjects } from './storage.js'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  }
}

test('FreshBite 20-step E2E state lifecycle (create, analyze, approve, mismatch, brief, edit, checklist, copy, refresh, delete)', async () => {
  globalThis.localStorage = createMemoryStorage()

  // 1-3. Create FreshBite project
  const project = createProjectRecord(FRESHBITE_SAMPLE_PROJECT)
  saveProjects([project])

  // 4-7. Attach analyzed requirements & clarification questions (including M-2)
  project.analysis = {
    status: 'ok',
    project_id: project.id,
    project_title: project.title,
    original_client_message: project.clientMessages,
    confirmed: [
      {
        id: 'CONF-1',
        title: 'Customer Login',
        description: 'Email and magic link/password login',
        category: 'feature',
        status: 'confirmed',
        source_quote: 'Customer login via email and magic link or password.',
        evidence_valid: true,
      },
      {
        id: 'CONF-2',
        title: 'Saturday CSV Export',
        description: 'Chef exports meal prep counts as CSV',
        category: 'deliverable',
        status: 'confirmed',
        source_quote: 'export total meal counts every Saturday morning as a CSV.',
        evidence_valid: true,
      },
    ],
    unclear: [
      {
        id: 'U-1',
        title: 'Online Payment vs Cash on Delivery',
        description: 'Stripe vs COD unclear',
        category: 'feature',
        status: 'unclear',
        source_quote: 'not sure if we need both at launch.',
        evidence_valid: true,
      },
    ],
    missing: [
      {
        id: 'M-2',
        title: 'Menu Content and Image Assets',
        description: 'Menu asset owner missing',
        category: 'responsibility',
        status: 'missing',
        source_quote: null,
        evidence_valid: true,
      },
    ],
    clarification_questions: [
      {
        id: 'Q-1',
        related_requirement_id: 'U-1',
        question: 'Online Stripe only or Cash on Delivery too?',
        developer_assumption: 'Stripe only',
        client_answer: '',
        resolution_status: 'unanswered',
        probability_wrong: 0.5,
        change_hours: 16,
        expected_rework_hours: 8,
      },
      {
        id: 'Q-2',
        related_requirement_id: 'M-2',
        question: "Who will provide the restaurant's menu items, descriptions, prices and food photographs?",
        developer_assumption: 'Client provides all photos',
        client_answer: '',
        resolution_status: 'unanswered',
        probability_wrong: 0.7,
        change_hours: 6,
        expected_rework_hours: 4.2,
      },
    ],
  }

  // 8-10. Record answers and explicitly approve Q-1 while leaving Q-2 mismatch unapproved
  project.analysis.clarification_questions[0].client_answer = 'stripe only'
  project.analysis.clarification_questions[0].resolution_status = 'approved'
  project.analysis.clarification_questions[1].client_answer = 'Developer uses placeholder stock images initially'
  project.analysis.clarification_questions[1].resolution_status = 'pending_review'
  project.mismatchReviews['Q-2'] = { reviewed: true, reviewedAt: new Date().toISOString() }

  // 12. Verify Mismatch Map
  const comparisons = buildMismatchComparisons(project)
  const mismatchSummary = summarizeMismatchComparisons(comparisons)
  assert.equal(mismatchSummary.matches, 1)
  assert.equal(mismatchSummary.mismatches, 1)
  assert.equal(mismatchSummary.reviewedMismatches, 1)
  assert.equal(comparisons[1].comparisonStatus, MISMATCH_STATUS.MISMATCH)

  // 13-15. Generate brief, manually edit, and update checklist
  const brief = buildManualFallbackBrief(project)
  brief.project_overview.summary = 'Confirmed FreshBite launch scope with founder.'
  project.briefState = { data: brief, hasManualEdits: true, source: 'backend' }

  const delItem = createChecklistItem({ title: 'Saturday CSV Export' })
  project.deliverablesChecklist = [toggleChecklistItemCompletion(delItem)]
  assert.equal(computeChecklistStats(project.deliverablesChecklist).completionPercentage, 100)

  // 16. Copy brief
  let copied = ''
  await copyTextToClipboard(formatBriefAsMarkdown(brief, project.deliverablesChecklist), {
    async writeText(val) {
      copied = val
    },
  })
  assert.ok(copied.includes('Confirmed FreshBite launch scope with founder.'))

  // 17-18. Save & refresh browser -> verify persistence
  saveProjects([project])
  const reloaded = loadProjects()
  assert.equal(reloaded.length, 1)
  assert.equal(reloaded[0].briefState.data.project_overview.summary, 'Confirmed FreshBite launch scope with founder.')
  assert.equal(reloaded[0].deliverablesChecklist[0].completed, true)
  assert.equal(reloaded[0].mismatchReviews['Q-2'].reviewed, true)

  // 19-20. Delete project -> verify removal
  saveProjects(reloaded.filter((p) => p.id !== project.id))
  assert.equal(loadProjects().length, 0)
})

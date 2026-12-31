import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMismatchComparisons,
  compareAssumptionAndAnswer,
  MISMATCH_STATUS,
  summarizeMismatchComparisons,
} from './mismatch.js'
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

test('1. Identical strings produce MATCH', () => {
  assert.equal(
    compareAssumptionAndAnswer('Stripe only', 'Stripe only'),
    MISMATCH_STATUS.MATCH
  )
})

test('2. Different strings produce MISMATCH', () => {
  assert.equal(
    compareAssumptionAndAnswer('Stripe only', 'Stripe and Cash on Delivery'),
    MISMATCH_STATUS.MISMATCH
  )
})

test('3. Leading and trailing spaces do not cause false mismatches', () => {
  assert.equal(
    compareAssumptionAndAnswer('  Email notifications only  ', 'Email notifications only   '),
    MISMATCH_STATUS.MATCH
  )
})

test('4. Different letter casing does not cause false mismatches', () => {
  assert.equal(
    compareAssumptionAndAnswer('Client Provides Menu Photos', 'client provides menu photos'),
    MISMATCH_STATUS.MATCH
  )
})

test('5. Null answers produce AWAITING ANSWER', () => {
  assert.equal(
    compareAssumptionAndAnswer('Stripe only', null),
    MISMATCH_STATUS.AWAITING_ANSWER
  )
})

test('6. Empty or whitespace-only answers produce AWAITING ANSWER (never MATCH)', () => {
  assert.equal(
    compareAssumptionAndAnswer('Stripe only', ''),
    MISMATCH_STATUS.AWAITING_ANSWER
  )
  assert.equal(
    compareAssumptionAndAnswer('   ', '   '),
    MISMATCH_STATUS.AWAITING_ANSWER
  )
})

test('7. Missing developer assumption is handled correctly', () => {
  assert.equal(
    compareAssumptionAndAnswer('', 'Client will supply food photos'),
    MISMATCH_STATUS.ASSUMPTION_NOT_PROVIDED
  )
  assert.equal(
    compareAssumptionAndAnswer(null, 'Client will supply food photos'),
    MISMATCH_STATUS.ASSUMPTION_NOT_PROVIDED
  )
})

test('8 & 12. Updating an answer recalculates status while preserving original values', () => {
  const project = createProjectRecord(FRESHBITE_SAMPLE_PROJECT)
  project.analysis = {
    confirmed: [],
    unclear: [
      { id: 'U-1', title: 'Online Payment vs Cash on Delivery' },
      { id: 'U-2', title: 'Order Notification Channels' },
    ],
    missing: [{ id: 'M-2', title: 'Menu Content and Image Assets' }],
    clarification_questions: [
      {
        id: 'Q-1',
        related_requirement_id: 'U-1',
        question: 'Which payment methods are required at launch?',
        developer_assumption: '  Stripe Only ',
        client_answer: 'Stripe and Cash on Delivery',
        resolution_status: 'pending_review',
      },
    ],
  }

  const before = buildMismatchComparisons(project)
  assert.equal(before[0].comparisonStatus, MISMATCH_STATUS.MISMATCH)
  assert.equal(before[0].developerAssumption, '  Stripe Only ')
  assert.equal(before[0].clientAnswer, 'Stripe and Cash on Delivery')

  // Update answer to match assumption (with different casing & whitespace)
  project.analysis.clarification_questions[0].client_answer = 'stripe only  '
  const after = buildMismatchComparisons(project)
  assert.equal(after[0].comparisonStatus, MISMATCH_STATUS.MATCH)
  assert.equal(after[0].developerAssumption, '  Stripe Only ')
  assert.equal(after[0].clientAnswer, 'stripe only  ')
})

test('9. Reviewed status persists in Local Storage after simulated browser refresh', () => {
  globalThis.localStorage = createMemoryStorage()
  const project = createProjectRecord(FRESHBITE_SAMPLE_PROJECT)
  project.analysis = {
    confirmed: [],
    unclear: [{ id: 'U-1', title: 'Online Payment vs Cash on Delivery' }],
    missing: [],
    clarification_questions: [
      {
        id: 'Q-U1',
        related_requirement_id: 'U-1',
        question: 'Online Payment vs Cash on Delivery?',
        developer_assumption: 'Stripe only',
        client_answer: 'Cash on Delivery required too',
        resolution_status: 'pending_review',
      },
    ],
  }
  project.mismatchReviews = {
    'Q-U1': { reviewed: true, reviewedAt: '2026-12-31T14:00:00.000Z' },
  }

  saveProjects([project])

  // Simulate browser refresh by loading fresh from Local Storage
  const reloadedProjects = loadProjects()
  assert.equal(reloadedProjects.length, 1)
  const comparisons = buildMismatchComparisons(reloadedProjects[0])
  assert.equal(comparisons[0].comparisonStatus, MISMATCH_STATUS.MISMATCH)
  assert.equal(comparisons[0].reviewed, true)
  assert.equal(comparisons[0].clientAnswer, 'Cash on Delivery required too')
  assert.equal(comparisons[0].developerAssumption, 'Stripe only')
})

test('10 & 11. Match does not auto-approve and Mismatch does not auto-reject', () => {
  const project = createProjectRecord(FRESHBITE_SAMPLE_PROJECT)
  project.analysis = {
    confirmed: [],
    unclear: [
      { id: 'U-1', title: 'Online Payment vs Cash on Delivery' },
      { id: 'U-2', title: 'Order Notification Channels' },
    ],
    missing: [{ id: 'M-2', title: 'Menu Content and Image Assets' }],
    clarification_questions: [
      {
        id: 'Q-MATCH',
        related_requirement_id: 'U-1',
        question: 'Payment mode?',
        developer_assumption: 'Stripe only',
        client_answer: 'stripe only',
        resolution_status: 'pending_review',
      },
      {
        id: 'Q-MISMATCH',
        related_requirement_id: 'U-2',
        question: 'Notifications?',
        developer_assumption: 'Email only',
        client_answer: 'Email + WhatsApp alerts',
        resolution_status: 'pending_review',
      },
      {
        id: 'Q-AWAIT',
        related_requirement_id: 'M-2',
        question: "Who will provide the restaurant's menu items, descriptions, prices and food photographs?",
        developer_assumption: 'Client provides menu items and food photographs',
        client_answer: '',
        resolution_status: 'unanswered',
      },
    ],
  }

  const comparisons = buildMismatchComparisons(project)
  const summary = summarizeMismatchComparisons(comparisons)

  assert.equal(summary.totalComparisons, 3)
  assert.equal(summary.matches, 1)
  assert.equal(summary.mismatches, 1)
  assert.equal(summary.awaitingAnswers, 1)

  const matchCard = comparisons.find((c) => c.questionId === 'Q-MATCH')
  const mismatchCard = comparisons.find((c) => c.questionId === 'Q-MISMATCH')
  assert.equal(matchCard.comparisonStatus, MISMATCH_STATUS.MATCH)
  assert.equal(matchCard.resolutionStatus, 'pending_review')
  assert.notEqual(matchCard.resolutionStatus, 'approved')

  assert.equal(mismatchCard.comparisonStatus, MISMATCH_STATUS.MISMATCH)
  assert.equal(mismatchCard.resolutionStatus, 'pending_review')
  assert.equal(mismatchCard.clientAnswer, 'Email + WhatsApp alerts')
})

/**
 * Deterministic Mismatch Detection Engine (Pure JS, no AI).
 *
 * Compares a clarification question's developer_assumption against client_answer
 * while leaving both original strings completely untouched.
 */

export const MISMATCH_STATUS = {
  MATCH: 'MATCH',
  MISMATCH: 'MISMATCH',
  AWAITING_ANSWER: 'AWAITING ANSWER',
  ASSUMPTION_NOT_PROVIDED: 'ASSUMPTION NOT PROVIDED',
}

function normalizeForComparison(value) {
  if (typeof value !== 'string') return ''
  return value.trim().toLowerCase()
}

export function compareAssumptionAndAnswer(developerAssumption, clientAnswer) {
  const normalizedAnswer = normalizeForComparison(clientAnswer)
  if (!normalizedAnswer) {
    return MISMATCH_STATUS.AWAITING_ANSWER
  }

  const normalizedAssumption = normalizeForComparison(developerAssumption)
  if (!normalizedAssumption) {
    return MISMATCH_STATUS.ASSUMPTION_NOT_PROVIDED
  }

  return normalizedAssumption === normalizedAnswer
    ? MISMATCH_STATUS.MATCH
    : MISMATCH_STATUS.MISMATCH
}

export function buildRequirementTitleIndex(analysis) {
  const map = new Map()
  if (!analysis) return map

  const buckets = [
    ...(analysis.confirmed || []),
    ...(analysis.unclear || []),
    ...(analysis.missing || []),
  ]
  for (const req of buckets) {
    if (req && req.id) {
      map.set(req.id, req.title || req.id)
    }
  }
  return map
}

export function buildMismatchComparisons(project) {
  const questions = project?.analysis?.clarification_questions || []
  const reviewsById = project?.mismatchReviews || {}
  const requirementTitles = buildRequirementTitleIndex(project?.analysis)

  return questions.map((question) => {
    const reviewRecord = reviewsById[question.id] || {}
    const developerAssumption = question.developer_assumption ?? null
    const clientAnswer = question.client_answer ?? null
    const comparisonStatus = compareAssumptionAndAnswer(
      developerAssumption,
      clientAnswer
    )

    return {
      questionId: question.id,
      relatedRequirementId: question.related_requirement_id || '',
      requirementName:
        requirementTitles.get(question.related_requirement_id) ||
        question.related_requirement_id ||
        'General Scope',
      question: question.question || '',
      developerAssumption,
      clientAnswer,
      comparisonStatus,
      reviewed: Boolean(reviewRecord.reviewed),
      reviewedAt: reviewRecord.reviewedAt || null,
      resolutionStatus: question.resolution_status || 'unanswered',
    }
  })
}

export function summarizeMismatchComparisons(comparisons = []) {
  const summary = {
    totalComparisons: comparisons.length,
    matches: 0,
    mismatches: 0,
    awaitingAnswers: 0,
    assumptionNotProvided: 0,
    reviewedMismatches: 0,
  }

  for (const item of comparisons) {
    switch (item.comparisonStatus) {
      case MISMATCH_STATUS.MATCH:
        summary.matches += 1
        break
      case MISMATCH_STATUS.MISMATCH:
        summary.mismatches += 1
        if (item.reviewed) {
          summary.reviewedMismatches += 1
        }
        break
      case MISMATCH_STATUS.AWAITING_ANSWER:
        summary.awaitingAnswers += 1
        break
      case MISMATCH_STATUS.ASSUMPTION_NOT_PROVIDED:
        summary.assumptionNotProvided += 1
        break
      default:
        break
    }
  }

  return summary
}

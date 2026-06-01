import { validateSuite } from './evaluator'
import { sampleSuite } from './sampleSuite'
import type { EvalSuite } from './types'

const STORAGE_KEY = 'evalforge-suite-v1'

export function loadSuite(): EvalSuite {
  if (typeof localStorage === 'undefined') {
    return sampleSuite
  }

  const stored = localStorage.getItem(STORAGE_KEY)
  if (!stored) {
    return sampleSuite
  }

  try {
    return validateSuite(JSON.parse(stored))
  } catch {
    return sampleSuite
  }
}

export function saveSuite(suite: EvalSuite): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(suite))
}

export function resetSuite(): EvalSuite {
  localStorage.removeItem(STORAGE_KEY)
  return sampleSuite
}

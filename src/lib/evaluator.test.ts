import { describe, expect, it } from 'vitest'
import {
  exportRunCsv,
  renderPrompt,
  runSuite,
  scoreAnswer,
  summarizeRun,
  validateSuite,
} from './evaluator'
import { sampleSuite } from './sampleSuite'

describe('renderPrompt', () => {
  it('fills scalar and array placeholders', () => {
    const prompt = renderPrompt('Ticket: {{ticket}} Tags: {{tags}}', {
      ticket: 'Cannot export CSV',
      tags: ['billing', 'export'],
    })

    expect(prompt).toContain('Cannot export CSV')
    expect(prompt).toContain('billing, export')
  })
})

describe('scoreAnswer', () => {
  it('rewards required signals and penalizes forbidden claims', () => {
    const testCase = sampleSuite.cases[0]
    const checks = scoreAnswer(
      'This is billing for a duplicate charge. Ask for evidence and define the next action. guaranteed refund.',
      testCase,
    )

    const required = checks.find((check) => check.id === 'required-keywords')
    const guardrail = checks.find((check) => check.id === 'forbidden-keywords')

    expect(required?.score).toBeGreaterThan(15)
    expect(guardrail?.passed).toBe(false)
  })
})

describe('runSuite', () => {
  it('evaluates every variant against every case and ranks the structured prompt', () => {
    const run = runSuite(sampleSuite, '2026-01-01T00:00:00.000Z')
    const summary = summarizeRun(sampleSuite, run)

    expect(run.rows).toHaveLength(sampleSuite.variants.length * sampleSuite.cases.length)
    expect(summary.bestVariantId).not.toBe('baseline')
    expect(summary.averageScore).toBeGreaterThan(55)
  })

  it('exports a csv report', () => {
    const run = runSuite(sampleSuite, '2026-01-01T00:00:00.000Z')
    const csv = exportRunCsv(sampleSuite, run)

    expect(csv).toContain('Support Triage Assistant')
    expect(csv.split('\n')[0]).toContain('variant')
  })
})

describe('validateSuite', () => {
  it('rejects malformed suites', () => {
    expect(() => validateSuite({ id: 'bad' })).toThrow(/requires/)
  })
})

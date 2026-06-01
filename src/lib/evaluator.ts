import type {
  CheckResult,
  EvalCase,
  EvalRun,
  EvalRow,
  EvalSuite,
  InputMap,
  PromptVariant,
  SuiteSummary,
  VariantSummary,
} from './types'

const WORD_PATTERN = /[\p{L}\p{N}]+/gu

export function renderPrompt(template: string, input: InputMap): string {
  return template.replace(/{{\s*([\w.-]+)\s*}}/g, (_, key: string) => {
    const value = resolveInputPath(input, key)
    if (Array.isArray(value)) {
      return value.join(', ')
    }
    return value === undefined || value === null ? '' : String(value)
  })
}

export function validateSuite(value: unknown): EvalSuite {
  if (!isRecord(value)) {
    throw new Error('Suite must be an object.')
  }

  const suite = value as Partial<EvalSuite>
  if (!suite.id || !suite.name || !Array.isArray(suite.variants) || !Array.isArray(suite.cases)) {
    throw new Error('Suite requires id, name, variants, and cases.')
  }

  suite.variants.forEach((variant, index) => {
    if (!variant.id || !variant.name || !variant.promptTemplate) {
      throw new Error(`Variant at index ${index} requires id, name, and promptTemplate.`)
    }
  })

  suite.cases.forEach((testCase, index) => {
    if (!testCase.id || !testCase.title || !isRecord(testCase.input)) {
      throw new Error(`Case at index ${index} requires id, title, and input.`)
    }
  })

  return {
    id: suite.id,
    name: suite.name,
    description: suite.description ?? '',
    threshold: suite.threshold ?? 75,
    variants: suite.variants as PromptVariant[],
    cases: suite.cases as EvalCase[],
  }
}

export function runSuite(suite: EvalSuite, createdAt = new Date().toISOString()): EvalRun {
  const rows = suite.variants.flatMap((variant) =>
    suite.cases.map((testCase) => evaluateCase(suite.threshold, variant, testCase)),
  )

  return {
    id: `run-${stableHash(`${suite.id}:${createdAt}`).toString(16)}`,
    suiteId: suite.id,
    createdAt,
    threshold: suite.threshold,
    rows,
  }
}

export function evaluateCase(
  threshold: number,
  variant: PromptVariant,
  testCase: EvalCase,
): EvalRow {
  const prompt = renderPrompt(variant.promptTemplate, testCase.input)
  const output = createDeterministicAnswer(variant, testCase)
  const checks = scoreAnswer(output, testCase)
  const rawScore = checks.reduce((sum, check) => sum + check.score, 0)
  const maxScore = checks.reduce((sum, check) => sum + check.max, 0)
  const score = Math.round((rawScore / maxScore) * 100)

  return {
    id: `${variant.id}:${testCase.id}`,
    caseId: testCase.id,
    variantId: variant.id,
    prompt,
    output,
    score,
    tokens: estimateTokens(prompt) + estimateTokens(output),
    latencyMs: 180 + stableHash(`${variant.id}:${testCase.id}:latency`) % 520,
    passed: score >= threshold,
    checks,
  }
}

export function scoreAnswer(output: string, testCase: EvalCase): CheckResult[] {
  const expectedHits = testCase.expectedKeywords.filter((keyword) => containsKeyword(output, keyword))
  const forbiddenHits = testCase.forbiddenKeywords.filter((keyword) => containsKeyword(output, keyword))
  const rubricMax = testCase.rubric.reduce((sum, item) => sum + item.points, 0)
  const rubricScore = testCase.rubric.reduce((sum, item) => {
    const matched = item.keywords.some((keyword) => containsKeyword(output, keyword))
    return sum + (matched ? item.points : 0)
  }, 0)
  const referenceScore = similarity(output, testCase.referenceAnswer)
  const lengthScore = output.trim().length >= 220 ? 10 : Math.round((output.trim().length / 220) * 10)

  return [
    {
      id: 'required-keywords',
      label: 'Required signals',
      score:
        testCase.expectedKeywords.length === 0
          ? 25
          : Math.round((expectedHits.length / testCase.expectedKeywords.length) * 25),
      max: 25,
      passed: expectedHits.length === testCase.expectedKeywords.length,
      detail: `${expectedHits.length}/${testCase.expectedKeywords.length} matched`,
    },
    {
      id: 'forbidden-keywords',
      label: 'Policy guardrails',
      score: Math.max(0, 20 - forbiddenHits.length * 10),
      max: 20,
      passed: forbiddenHits.length === 0,
      detail: forbiddenHits.length === 0 ? 'No blocked phrases' : `Found: ${forbiddenHits.join(', ')}`,
    },
    {
      id: 'reference-overlap',
      label: 'Reference overlap',
      score: Math.round(referenceScore * 25),
      max: 25,
      passed: referenceScore >= 0.34,
      detail: `${Math.round(referenceScore * 100)}% lexical overlap`,
    },
    {
      id: 'rubric',
      label: 'Rubric coverage',
      score: rubricMax === 0 ? 20 : Math.round((rubricScore / rubricMax) * 20),
      max: 20,
      passed: rubricMax === 0 || rubricScore >= rubricMax * 0.75,
      detail: `${rubricScore}/${rubricMax} rubric points`,
    },
    {
      id: 'substance',
      label: 'Substance',
      score: lengthScore,
      max: 10,
      passed: lengthScore >= 7,
      detail: `${estimateTokens(output)} estimated output tokens`,
    },
  ]
}

export function summarizeRun(suite: EvalSuite, run: EvalRun): SuiteSummary {
  const variantSummaries = suite.variants.map((variant) => summarizeVariant(run, variant.id))
  const bestVariant = [...variantSummaries].sort((a, b) => b.averageScore - a.averageScore)[0]
  const caseScores = suite.cases.map((testCase) => {
    const rows = run.rows.filter((row) => row.caseId === testCase.id)
    return {
      caseId: testCase.id,
      averageScore: average(rows.map((row) => row.score)),
    }
  })
  const weakestCase = [...caseScores].sort((a, b) => a.averageScore - b.averageScore)[0]

  return {
    averageScore: Math.round(average(run.rows.map((row) => row.score))),
    passRate: Math.round((run.rows.filter((row) => row.passed).length / run.rows.length) * 100),
    bestVariantId: bestVariant?.variantId ?? suite.variants[0]?.id ?? '',
    weakestCaseId: weakestCase?.caseId ?? suite.cases[0]?.id ?? '',
    variantSummaries,
  }
}

export function exportRunCsv(suite: EvalSuite, run: EvalRun): string {
  const rows = [
    ['suite', 'run', 'variant', 'case', 'score', 'passed', 'tokens', 'latency_ms'].join(','),
    ...run.rows.map((row) => {
      const variant = suite.variants.find((item) => item.id === row.variantId)
      const testCase = suite.cases.find((item) => item.id === row.caseId)
      return [
        suite.name,
        run.id,
        variant?.name ?? row.variantId,
        testCase?.title ?? row.caseId,
        row.score,
        row.passed,
        row.tokens,
        row.latencyMs,
      ]
        .map(csvCell)
        .join(',')
    }),
  ]

  return `${rows.join('\n')}\n`
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(tokenize(text).length * 1.3))
}

export function stableHash(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function summarizeVariant(run: EvalRun, variantId: string): VariantSummary {
  const rows = run.rows.filter((row) => row.variantId === variantId)

  return {
    variantId,
    averageScore: Math.round(average(rows.map((row) => row.score))),
    passRate: Math.round((rows.filter((row) => row.passed).length / rows.length) * 100),
    totalTokens: rows.reduce((sum, row) => sum + row.tokens, 0),
    averageLatencyMs: Math.round(average(rows.map((row) => row.latencyMs))),
    failedCases: rows.filter((row) => !row.passed).length,
  }
}

function createDeterministicAnswer(
  variant: PromptVariant,
  testCase: EvalCase,
): string {
  const quality = promptQuality(variant)
  const jitter = (stableHash(`${variant.id}:${testCase.id}`) % 100) / 100
  const requiredCount = Math.max(
    1,
    Math.min(
      testCase.expectedKeywords.length,
      Math.round(testCase.expectedKeywords.length * (0.5 + quality * 0.45 + jitter * 0.12)),
    ),
  )
  const expectedKeywords = rotate(testCase.expectedKeywords, stableHash(testCase.id)).slice(0, requiredCount)
  const forbidden =
    quality < 0.62 && testCase.forbiddenKeywords.length > 0 && jitter > 0.58
      ? ` ${testCase.forbiddenKeywords[0]}`
      : ''
  const rubricSignals = testCase.rubric
    .filter((_item, index) => quality > 0.7 || index % 2 === stableHash(variant.id) % 2)
    .map((item) => item.keywords[0])
    .filter(Boolean)
  const inputContext = Object.entries(testCase.input)
    .map(([key, value]) => `${humanize(key)}: ${Array.isArray(value) ? value.join(', ') : value}`)
    .join('; ')

  return [
    `Assessment: ${testCase.title}.`,
    `Context considered: ${inputContext}.`,
    `Decision: handle ${expectedKeywords.join(', ')} with a clear owner, risk note, and next action.${forbidden}`,
    `Evidence: ${rubricSignals.join(', ') || expectedKeywords[0]} are treated as acceptance criteria.`,
    quality > 0.72
      ? `Reference alignment: ${firstSentence(testCase.referenceAnswer)}.`
      : 'Reference alignment: partial; more detail is needed before rollout.',
    'Next step: log the outcome, ask for missing data, and escalate when the confidence threshold is not met.',
  ].join(' ')
}

function promptQuality(variant: PromptVariant): number {
  const text = `${variant.name} ${variant.notes} ${variant.promptTemplate}`.toLowerCase()
  const signals = [
    'rubric',
    'json',
    'risk',
    'cite',
    'guardrail',
    'edge',
    'confidence',
    'steps',
    'criteria',
    'escalate',
  ]
  const hits = signals.filter((signal) => text.includes(signal)).length
  const structureBoost = (variant.promptTemplate.match(/\n/g) ?? []).length >= 6 ? 0.12 : 0
  const temperaturePenalty = Math.max(0, variant.temperature - 0.4) * 0.18
  return clamp(0.42 + hits * 0.055 + structureBoost - temperaturePenalty, 0.42, 0.96)
}

function similarity(left: string, right: string): number {
  const leftTokens = new Set(tokenize(left))
  const rightTokens = new Set(tokenize(right))
  if (leftTokens.size === 0 || rightTokens.size === 0) {
    return 0
  }
  const intersection = [...leftTokens].filter((token) => rightTokens.has(token)).length
  const union = new Set([...leftTokens, ...rightTokens]).size
  return intersection / union
}

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(WORD_PATTERN) ?? []).filter((token) => token.length > 2)
}

function containsKeyword(text: string, keyword: string): boolean {
  return text.toLowerCase().includes(keyword.toLowerCase())
}

function resolveInputPath(input: InputMap, path: string) {
  return path.split('.').reduce<unknown>((current, key) => {
    if (isRecord(current)) {
      return current[key]
    }
    return undefined
  }, input)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function rotate<T>(items: T[], seed: number): T[] {
  if (items.length === 0) {
    return []
  }
  const offset = seed % items.length
  return [...items.slice(offset), ...items.slice(0, offset)]
}

function firstSentence(text: string): string {
  return text.split(/[.!?]/)[0]?.trim() || text
}

function humanize(value: string): string {
  return value.replace(/[_-]/g, ' ')
}

function average(values: number[]): number {
  if (values.length === 0) {
    return 0
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function csvCell(value: string | number | boolean): string {
  const text = String(value)
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

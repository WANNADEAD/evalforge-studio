export type Primitive = string | number | boolean | null

export type InputMap = Record<string, Primitive | Primitive[]>

export type RubricItem = {
  id: string
  label: string
  description: string
  points: number
  keywords: string[]
}

export type EvalCase = {
  id: string
  title: string
  tags: string[]
  input: InputMap
  expectedKeywords: string[]
  forbiddenKeywords: string[]
  referenceAnswer: string
  rubric: RubricItem[]
  weight: number
}

export type PromptVariant = {
  id: string
  name: string
  model: string
  temperature: number
  promptTemplate: string
  notes: string
}

export type EvalSuite = {
  id: string
  name: string
  description: string
  threshold: number
  variants: PromptVariant[]
  cases: EvalCase[]
}

export type CheckResult = {
  id: string
  label: string
  score: number
  max: number
  passed: boolean
  detail: string
}

export type EvalRow = {
  id: string
  caseId: string
  variantId: string
  prompt: string
  output: string
  score: number
  tokens: number
  latencyMs: number
  passed: boolean
  checks: CheckResult[]
}

export type EvalRun = {
  id: string
  suiteId: string
  createdAt: string
  threshold: number
  rows: EvalRow[]
}

export type VariantSummary = {
  variantId: string
  averageScore: number
  passRate: number
  totalTokens: number
  averageLatencyMs: number
  failedCases: number
}

export type SuiteSummary = {
  averageScore: number
  passRate: number
  bestVariantId: string
  weakestCaseId: string
  variantSummaries: VariantSummary[]
}

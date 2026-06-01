import {
  Activity,
  Braces,
  ClipboardList,
  Download,
  Gauge,
  GitCompareArrows,
  Play,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Terminal,
  Trophy,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import './App.css'
import { exportRunCsv, runSuite, summarizeRun } from './lib/evaluator'
import { loadSuite, resetSuite, saveSuite } from './lib/storage'
import type { EvalCase, EvalRow, EvalSuite, PromptVariant } from './lib/types'

type View = 'overview' | 'cases' | 'prompt' | 'export'

const viewLabels: Record<View, string> = {
  overview: 'Overview',
  cases: 'Cases',
  prompt: 'Prompt',
  export: 'Export',
}

function App() {
  const [suite, setSuite] = useState<EvalSuite>(() => loadSuite())
  const [selectedVariantId, setSelectedVariantId] = useState(suite.variants[1]?.id ?? suite.variants[0]?.id)
  const [selectedCaseId, setSelectedCaseId] = useState(suite.cases[0]?.id)
  const [view, setView] = useState<View>('overview')
  const [filter, setFilter] = useState('')
  const [runStamp, setRunStamp] = useState(new Date().toISOString())

  useEffect(() => {
    saveSuite(suite)
  }, [suite])

  const run = useMemo(() => runSuite(suite, runStamp), [suite, runStamp])
  const summary = useMemo(() => summarizeRun(suite, run), [suite, run])
  const selectedVariant = suite.variants.find((variant) => variant.id === selectedVariantId) ?? suite.variants[0]
  const selectedCase = suite.cases.find((testCase) => testCase.id === selectedCaseId) ?? suite.cases[0]
  const selectedRow = run.rows.find(
    (row) => row.variantId === selectedVariant.id && row.caseId === selectedCase.id,
  )
  const filteredCases = suite.cases.filter((testCase) =>
    `${testCase.title} ${testCase.tags.join(' ')}`.toLowerCase().includes(filter.toLowerCase()),
  )
  const bestVariant = suite.variants.find((variant) => variant.id === summary.bestVariantId)
  const weakestCase = suite.cases.find((testCase) => testCase.id === summary.weakestCaseId)

  function updateVariant(nextVariant: PromptVariant) {
    setSuite((current) => ({
      ...current,
      variants: current.variants.map((variant) =>
        variant.id === nextVariant.id ? nextVariant : variant,
      ),
    }))
  }

  function downloadJson() {
    downloadText('evalforge-run.json', JSON.stringify({ suite, run, summary }, null, 2), 'application/json')
  }

  function downloadCsv() {
    downloadText('evalforge-run.csv', exportRunCsv(suite, run), 'text/csv')
  }

  function restoreSample() {
    const nextSuite = resetSuite()
    setSuite(nextSuite)
    setSelectedVariantId(nextSuite.variants[1]?.id ?? nextSuite.variants[0]?.id)
    setSelectedCaseId(nextSuite.cases[0]?.id)
    setRunStamp(new Date().toISOString())
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="Evaluation navigation">
        <div className="brand">
          <div className="brand-mark">
            <Gauge size={22} aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">EvalForge</p>
            <h1>{suite.name}</h1>
          </div>
        </div>

        <nav className="nav-list" aria-label="Views">
          {(Object.keys(viewLabels) as View[]).map((item) => (
            <button
              className={view === item ? 'nav-item active' : 'nav-item'}
              key={item}
              onClick={() => setView(item)}
              type="button"
            >
              {viewIcon(item)}
              <span>{viewLabels[item]}</span>
            </button>
          ))}
        </nav>

        <section className="side-section" aria-label="Prompt variants">
          <div className="section-title">Variants</div>
          <div className="variant-list">
            {suite.variants.map((variant) => {
              const variantSummary = summary.variantSummaries.find((item) => item.variantId === variant.id)
              return (
                <button
                  className={selectedVariant.id === variant.id ? 'variant-button active' : 'variant-button'}
                  key={variant.id}
                  onClick={() => {
                    setSelectedVariantId(variant.id)
                    setView('prompt')
                  }}
                  type="button"
                >
                  <span>{variant.name}</span>
                  <strong>{variantSummary?.averageScore ?? 0}</strong>
                </button>
              )
            })}
          </div>
        </section>

        <section className="side-section" aria-label="Selected run">
          <div className="run-chip">
            <Activity size={16} aria-hidden="true" />
            <span>{run.id}</span>
          </div>
        </section>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Local prompt regression suite</p>
            <h2>{viewLabels[view]}</h2>
          </div>
          <div className="toolbar" aria-label="Run controls">
            <button className="icon-button" onClick={() => setRunStamp(new Date().toISOString())} title="Run suite" type="button">
              <Play size={18} aria-hidden="true" />
            </button>
            <button className="icon-button" onClick={downloadCsv} title="Download CSV" type="button">
              <Download size={18} aria-hidden="true" />
            </button>
            <button className="icon-button" onClick={downloadJson} title="Download JSON" type="button">
              <Braces size={18} aria-hidden="true" />
            </button>
            <button className="icon-button" onClick={restoreSample} title="Reset suite" type="button">
              <RotateCcw size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        {view === 'overview' && (
          <Overview
            bestVariant={bestVariant}
            runRows={run.rows}
            selectedCase={selectedCase}
            selectedRow={selectedRow}
            summaryAverage={summary.averageScore}
            summaryPassRate={summary.passRate}
            suite={suite}
            weakestCase={weakestCase}
          />
        )}

        {view === 'cases' && (
          <CasesView
            cases={filteredCases}
            filter={filter}
            onFilter={setFilter}
            onSelectCase={(id) => {
              setSelectedCaseId(id)
              setView('overview')
            }}
            rows={run.rows}
            selectedCaseId={selectedCase.id}
            selectedVariantId={selectedVariant.id}
          />
        )}

        {view === 'prompt' && (
          <PromptView selectedVariant={selectedVariant} selectedRow={selectedRow} onUpdateVariant={updateVariant} />
        )}

        {view === 'export' && <ExportView runId={run.id} onDownloadCsv={downloadCsv} onDownloadJson={downloadJson} />}
      </section>
    </main>
  )
}

function Overview({
  bestVariant,
  runRows,
  selectedCase,
  selectedRow,
  summaryAverage,
  summaryPassRate,
  suite,
  weakestCase,
}: {
  bestVariant?: PromptVariant
  runRows: EvalRow[]
  selectedCase: EvalCase
  selectedRow?: EvalRow
  summaryAverage: number
  summaryPassRate: number
  suite: EvalSuite
  weakestCase?: EvalCase
}) {
  return (
    <div className="content-grid">
      <section className="metrics-row" aria-label="Run metrics">
        <Metric icon={<Trophy size={18} />} label="Average" value={summaryAverage.toString()} tone={scoreTone(summaryAverage)} />
        <Metric icon={<ShieldCheck size={18} />} label="Pass rate" value={`${summaryPassRate}%`} tone={scoreTone(summaryPassRate)} />
        <Metric icon={<GitCompareArrows size={18} />} label="Best" value={bestVariant?.name ?? '-'} tone="good" />
        <Metric icon={<ClipboardList size={18} />} label="Weakest" value={weakestCase?.title ?? '-'} tone="warn" />
      </section>

      <section className="panel wide-panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Variant scorecard</p>
            <h3>Prompt comparison</h3>
          </div>
          <span className="threshold">Threshold {suite.threshold}</span>
        </div>
        <div className="score-table">
          {suite.variants.map((variant) => {
            const rows = runRows.filter((row) => row.variantId === variant.id)
            const averageScore = Math.round(rows.reduce((sum, row) => sum + row.score, 0) / rows.length)
            return (
              <div className="score-row" key={variant.id}>
                <div>
                  <strong>{variant.name}</strong>
                  <span>{variant.model} / temp {variant.temperature}</span>
                </div>
                <div className="bar-track" aria-hidden="true">
                  <div className={`bar-fill ${scoreTone(averageScore)}`} style={{ width: `${averageScore}%` }} />
                </div>
                <strong className={`score ${scoreTone(averageScore)}`}>{averageScore}</strong>
              </div>
            )
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header compact">
          <div>
            <p className="eyebrow">Selected case</p>
            <h3>{selectedCase.title}</h3>
          </div>
          <span className={`status-pill ${selectedRow?.passed ? 'good' : 'bad'}`}>
            {selectedRow?.passed ? 'Pass' : 'Fail'}
          </span>
        </div>
        <div className="case-text">{String(selectedCase.input.ticket ?? '')}</div>
        <div className="tag-row">
          {selectedCase.tags.map((tag) => (
            <span className="tag" key={tag}>
              {tag}
            </span>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header compact">
          <div>
            <p className="eyebrow">Checks</p>
            <h3>{selectedRow?.score ?? 0} score</h3>
          </div>
        </div>
        <div className="checks-list">
          {selectedRow?.checks.map((check) => (
            <div className="check-row" key={check.id}>
              <div>
                <strong>{check.label}</strong>
                <span>{check.detail}</span>
              </div>
              <span className={check.passed ? 'mini-score good' : 'mini-score bad'}>
                {check.score}/{check.max}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function CasesView({
  cases,
  filter,
  onFilter,
  onSelectCase,
  rows,
  selectedCaseId,
  selectedVariantId,
}: {
  cases: EvalCase[]
  filter: string
  onFilter: (value: string) => void
  onSelectCase: (id: string) => void
  rows: EvalRow[]
  selectedCaseId: string
  selectedVariantId: string
}) {
  return (
    <section className="panel fill-panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Dataset</p>
          <h3>Cases</h3>
        </div>
        <label className="search-box">
          <Search size={16} aria-hidden="true" />
          <input value={filter} onChange={(event) => onFilter(event.target.value)} placeholder="Filter cases" />
        </label>
      </div>
      <div className="case-list">
        {cases.map((testCase) => {
          const row = rows.find((item) => item.caseId === testCase.id && item.variantId === selectedVariantId)
          return (
            <button
              className={selectedCaseId === testCase.id ? 'case-row active' : 'case-row'}
              key={testCase.id}
              onClick={() => onSelectCase(testCase.id)}
              type="button"
            >
              <div>
                <strong>{testCase.title}</strong>
                <span>{testCase.tags.join(' / ')}</span>
              </div>
              <span className={`score ${scoreTone(row?.score ?? 0)}`}>{row?.score ?? 0}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

function PromptView({
  onUpdateVariant,
  selectedRow,
  selectedVariant,
}: {
  onUpdateVariant: (variant: PromptVariant) => void
  selectedRow?: EvalRow
  selectedVariant: PromptVariant
}) {
  return (
    <div className="prompt-layout">
      <section className="panel prompt-editor">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Variant</p>
            <h3>{selectedVariant.name}</h3>
          </div>
          <button className="text-button" title="Saved locally" type="button">
            <Save size={16} aria-hidden="true" />
            <span>Saved</span>
          </button>
        </div>
        <label>
          <span>Name</span>
          <input
            value={selectedVariant.name}
            onChange={(event) => onUpdateVariant({ ...selectedVariant, name: event.target.value })}
          />
        </label>
        <label>
          <span>Notes</span>
          <input
            value={selectedVariant.notes}
            onChange={(event) => onUpdateVariant({ ...selectedVariant, notes: event.target.value })}
          />
        </label>
        <label>
          <span>Prompt template</span>
          <textarea
            value={selectedVariant.promptTemplate}
            onChange={(event) => onUpdateVariant({ ...selectedVariant, promptTemplate: event.target.value })}
            spellCheck={false}
          />
        </label>
      </section>

      <section className="panel output-panel">
        <div className="panel-header compact">
          <div>
            <p className="eyebrow">Simulated output</p>
            <h3>{selectedRow?.score ?? 0} score</h3>
          </div>
        </div>
        <pre>{selectedRow?.output}</pre>
      </section>
    </div>
  )
}

function ExportView({
  onDownloadCsv,
  onDownloadJson,
  runId,
}: {
  onDownloadCsv: () => void
  onDownloadJson: () => void
  runId: string
}) {
  return (
    <section className="panel export-panel">
      <div className="terminal-card" aria-label="CLI command">
        <Terminal size={18} aria-hidden="true" />
        <code>npm run cli -- examples/support-triage-suite.json --csv run.csv --fail-under 78</code>
      </div>
      <div className="export-actions">
        <button className="primary-button" onClick={onDownloadCsv} type="button">
          <Download size={18} aria-hidden="true" />
          <span>CSV</span>
        </button>
        <button className="primary-button secondary" onClick={onDownloadJson} type="button">
          <Braces size={18} aria-hidden="true" />
          <span>JSON</span>
        </button>
      </div>
      <p className="muted">Current run: {runId}</p>
    </section>
  )
}

function Metric({
  icon,
  label,
  tone,
  value,
}: {
  icon: ReactNode
  label: string
  tone: 'good' | 'warn' | 'bad'
  value: string
}) {
  return (
    <article className={`metric-card ${tone}`}>
      <span>{icon}</span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>
    </article>
  )
}

function viewIcon(view: View) {
  const size = 17
  if (view === 'overview') return <Gauge size={size} aria-hidden="true" />
  if (view === 'cases') return <ClipboardList size={size} aria-hidden="true" />
  if (view === 'prompt') return <GitCompareArrows size={size} aria-hidden="true" />
  return <Download size={size} aria-hidden="true" />
}

function scoreTone(score: number): 'good' | 'warn' | 'bad' {
  if (score >= 82) return 'good'
  if (score >= 70) return 'warn'
  return 'bad'
}

function downloadText(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export default App

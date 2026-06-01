# Architecture

EvalForge Studio is local-first. The browser app and CLI share the same TypeScript evaluation engine, so prompt changes can be inspected visually and enforced in CI with the same scoring code.

## Modules

- `src/lib/types.ts` defines the suite, case, prompt variant, run, and summary contracts.
- `src/lib/evaluator.ts` renders templates, runs deterministic simulations, scores outputs, summarizes runs, and exports CSV.
- `src/lib/sampleSuite.ts` contains the bundled support-triage demo suite.
- `src/cli/index.ts` evaluates a JSON suite from the terminal and can fail CI with `--fail-under`.
- `src/App.tsx` is the local workbench for comparing variants, editing prompts, and exporting run artifacts.

## Scoring Model

Each output receives five checks:

- Required signals: coverage of expected keywords.
- Policy guardrails: absence of forbidden phrases.
- Reference overlap: lexical similarity with the reference answer.
- Rubric coverage: weighted rubric keyword coverage.
- Substance: a lightweight completeness score based on response length.

The included provider is deterministic by design. It makes tests stable while preserving enough variance to show how prompt structure affects score. A hosted model provider can be added behind the same `evaluateCase` boundary.

## CI Usage

```bash
npm run cli -- examples/support-triage-suite.json --fail-under 78
```

This command exits with status `2` when the suite average falls below the threshold.

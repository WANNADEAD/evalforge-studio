# EvalForge Studio

EvalForge Studio is a local-first prompt evaluation workbench for teams that want repeatable checks before changing an AI prompt. It combines a React dashboard, a deterministic TypeScript scoring engine, and a CLI that can run in CI.

The bundled demo evaluates support-triage prompts across realistic cases: billing, enterprise outages, security reports, feature requests, and privacy export requests.

## Features

- Compare multiple prompt variants against the same dataset.
- Score outputs with required signals, forbidden phrases, reference overlap, rubric coverage, and substance checks.
- Edit prompt templates in the browser and see scores update immediately.
- Export run results as JSON or CSV.
- Run the same suite from the terminal with a failing threshold for CI.
- Keep all sample data and simulated outputs local.

## Quick Start

```bash
npm install
npm run dev
```

Open the local Vite URL printed in the terminal.

## CLI

```bash
npm run cli -- examples/support-triage-suite.json
npm run cli -- examples/support-triage-suite.json --csv run.csv
npm run cli -- examples/support-triage-suite.json --fail-under 70
```

`--fail-under` exits with status `2` when the suite average is below the target.

## Scripts

```bash
npm run lint
npm run test
npm run build
```

## Project Structure

```text
src/
  cli/              terminal runner
  lib/              shared scoring engine and sample suite
  App.tsx           evaluation dashboard
examples/           suite JSON files
docs/               architecture notes
```

## Why This Exists

Prompt changes are code changes. EvalForge gives those changes a review surface: fixtures, rubrics, pass thresholds, exports, and CI checks. The current provider is deterministic so tests are stable; a hosted model adapter can be added behind the same evaluation boundary.

## License

MIT

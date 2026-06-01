# Contributing

Thanks for taking a look at EvalForge Studio.

## Local Setup

```bash
npm install
npm run dev
```

## Checks

```bash
npm run lint
npm run test
npm run build
```

## Pull Requests

- Keep evaluation behavior deterministic unless the change explicitly adds a real provider adapter.
- Add or update tests for scoring changes.
- Include a short note in the PR body explaining the prompt-evaluation use case.

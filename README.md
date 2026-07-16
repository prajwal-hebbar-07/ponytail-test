# Plan Review

Plan Review is a small, browser-only React application for reviewing Markdown implementation plans. Paste a plan, preview its rendered sections, and attach categorized comments to each heading. Reviews are saved locally and can be transferred as JSON.

## Run locally

Requirements: Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm run dev
```

Vite prints the local development URL. No server, account, or environment variables are required.

## Validate

```bash
npm test
npm run typecheck
npm run build
```

## How it works

- Markdown is rendered with `react-markdown` and `remark-gfm`; raw HTML is intentionally not enabled.
- Every Markdown heading starts a reviewable section. A heading-free document is treated as one “Plan” section, and headings inside fenced code blocks are ignored.
- Comments store the section slug and title present when they were created. If a heading is later removed, its comments remain available under “Unlinked comments.”
- The complete `{ version, plan, comments }` document is written to `localStorage` after each change.
- Export downloads that same document as JSON. Import validates its structure before replacing the current review and displays an error for malformed or incompatible files.
- The application is entirely client-side by design: there is no authentication, backend, database, collaboration layer, or deployment configuration.

The main review rules and serialization logic live in `src/review.ts`, which keeps browser persistence, import/export, filtering, and tests on the same data model.

# AUCTIS · Inspectable reasoning workspace

A desktop frontend prototype by Steven Adkins, designed and implemented with Codex assistance. It explores how an attorney could move from a legal question to conditions, supporting and opposing reasoning, source details and unresolved material.

This showcase contains the frontend source. It does not include a Python research system, private snapshots, client records or original assignment materials. Its workflow runs software checks only; it does not deploy a website. The earlier hosted demonstration is a separate, older release.

**Hypothetical example. Provisional — attorney review required.** Software validation does not establish legal support, source authenticity or a legal result. Do not use client or privileged information in this prototype.

## Interface preview

Actual screenshots of the invented Harborpoint example in this source version. These previews contain no imported research data; they are images, not a live deployment.

![Harborpoint workspace showing the hypothetical legal question, connected reasoning and inspector with review safeguards](docs/images/harborpoint-workspace.png)

![Optional six-step guide highlighting the fictional Harborpoint workspace while keeping the real controls available](docs/images/harborpoint-guide.png)

## Explore the interface

- **Explore fictional example** opens the invented Harborpoint matter. Navigate its seven views, inspect connected entities, compare fictional assumptions, undo a change or restore the baseline. All scenario outcomes remain undetermined.
- **Inspect local Python result** opens the local import screen; choose **Choose Python JSON file** to select a supported saved result. It parses a file you explicitly choose in the browser; it does not run Python or upload the file. No real sample is included, and arbitrary Python output is not supported. Refresh clears the imported browser copy.
- **Start guided tour**, **Tour** and **Help → Replay guide** open the same optional six-step guide. Skip or finish returns to the starting reading context. **Focus highlighted section** moves focus to the actual destination without activating it.
- **Read** expands supplied fragments and their separate attribution. Candidate/context categories, legal support and source authenticity remain independent. Missing records are requests, not supplied matter evidence.

The fictional example has zero verified authorities and no supplied judicial passages. The manual reader preserves supported input text without authenticating it. Colors identify roles and states, not legal confidence.

## Run locally

Requires Node.js 22.12+ or 24 and npm. Dependencies are pinned in the lockfile.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite. Runtime icons, fonts and fictional data are local; no API key, model or account is required. Dependency installation needs network access. Only two enumerated fictional scenario preferences may be saved in browser storage. Imported content and inspection history remain in memory.

```sh
npm run typecheck
npm run lint
npm run format:check
npm test -- --maxWorkers=1
npm run build
npx playwright install chromium
npm run test:e2e
```

Three optional unit cases require a separately authorized external sample and are skipped in this source-only showcase. No sample path or data is configured in CI. The other component, domain, parser and transport tests use invented inputs; browser regression uses the fictional example. See [verification scope](docs/VERIFICATION.md) for actual local checks and limitations.

## Implementation

React, TypeScript, Vite and Zod support a shared inspection interface, strict input validation, immutable data and independent review states. The source retains both fictional and manual-import journeys. The public build configuration disables the stored-snapshot development connection and includes no service or live backend. See [architecture and boundaries](docs/ARCHITECTURE.md).

Desktop is the primary target; narrower windows are functional fallbacks. No accounts, collaboration, source authentication, durable attorney review record, matter uploads, arbitrary legal-question generation or live legal reasoning is implemented. Engineering and accessibility checks do not replace practitioner review.

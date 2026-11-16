# AUCTIS · Legal reasoning workspace

A desktop frontend prototype by Steven Adkins, developed with Codex assistance. It explores how an attorney could inspect a legal question, follow competing reasoning to its sources, identify missing evidence and compare fictional assumptions.

**[Open the interactive demo](https://trinegod.github.io/auctis-legal-crm/)** — no installation or account required. Choose **Tour** for eight explanatory pop-ups or **Colors** for the visual legend.

**Hypothetical demo data. Provisional — attorney review required.** Zero verified authorities. No connection to the separate Python research prototype. The conditional engine demonstrates interface behavior, not legal analysis. Do not enter client information.

![The implemented AUCTIS reasoning workspace](screenshots/workspace-1440x900.png)

## Explore

Seven connected views share a normalized fictional Harborpoint matter: Workspace, Decision Path, Arguments, Authorities, Open Questions, Scenario Lab and Activity. Select a condition to inspect its explanation, follow an argument to its evidence, and inspect missing source attribution. Change a fictional premise, compare it with the baseline, undo it or reset. Search and watermarked text export operate locally. Activity records this visit’s fictional input changes only; it is not a legal audit trail.

Blue marks selection and fictional assumptions, amber marks unresolved review, green marks a supporting argument and coral marks a challenge. Color never establishes correctness, source verification or approval.

![Fictional scenario comparison](screenshots/scenario-1440x900.png)

## Develop

Requires Node.js 22.12+ or 24 and npm:

```sh
npm ci
npm run dev
```

The app uses React, TypeScript and Vite. No API key is required. Runtime data, fonts and icons are bundled locally. Only two enumerated fictional scenario choices may be stored in this browser. The hosted page is served by GitHub Pages; the app itself adds no telemetry or remote research calls.

## Verify and package

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run package:desktop
npm run test:desktop
```

The portable build creates `handoff/desktop/AUCTIS-Desktop/START-HERE.html` and a self-contained `AUCTIS.html`. Open either on disk in Chrome or Edge without developer tools. The file-origin test blocks networking and checks actual navigation, scenario operations and export. Browser file storage can vary.

GitHub Actions runs checks before deploying the public demonstration. [Workflow results](https://github.com/trinegod/auctis-legal-crm/actions) and [verification scope](docs/QA_REPORT.md) distinguish executed tests from remaining practitioner review.

## Architecture and limits

`src/domain/` contains strict schemas, relationship validation, deterministic scenario evaluation and guarded preference serialization. `src/data/fixture.ts` contains 33 normalized entities with stable IDs. `src/state/` owns shared selection, hash navigation, undo and local events. Views reuse the same records and inspector. The read-only fixture provider is a proposed integration boundary; the current UI consumes the validated local fixture directly.

See the [future integration contract](docs/INTEGRATION_CONTRACT.md) and [demo limitations](docs/DEMO_LIMITATIONS.md). All nine supported scenario combinations remain undetermined. No source passage, legal conclusion, backend connection, authenticated user, production CRM record or durable review record is claimed.

Desktop is the primary target; narrower layouts are fallbacks. Physical-device tests, Firefox/Safari validation, human screen-reader review, uncoached practitioner testing and substantive legal review remain separate work. Original assignment materials and private reference screenshots are excluded from this public repository.

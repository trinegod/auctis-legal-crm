# Developer-tool security follow-up

8 December 2026. This is a focused dependency correction after the initial public showcase publication, not an application redesign or a live deployment.

## Finding and correction

The initial GitHub Actions run passed its software checks, but its fresh install reported 11 affected dependency entries: eight moderate and three critical. These entries represented nine distinct advisories and their propagated dependency paths. The runtime-only audit reported zero. A passing workflow without an audit gate did not establish a clean development dependency tree.

The update pins Vitest 4.1.12 and typescript-eslint 8.73.0. The updated lockfile resolves cross-spawn 7.1.2 and minimatch 11.0.12; the vulnerable Tinypool dependency is removed. The Vitest 4 migration guidance was reviewed and the existing test catalog and assertions were retained. No forced audit fix, override, new direct dependency or runtime-package change was used.

Only development/test/lint dependency paths changed: 28 version updates, three transitive additions and ten removals. All 49 application files and 18 test/helper files remained unchanged. The four generated production assets are byte-for-byte identical to the original public showcase build. Judicial-source handling, uncertainty states and validation behavior were not changed.

## Executed checks

- A clean isolated install succeeded. Full and runtime-only npm audits each reported zero known vulnerabilities; an independent reviewer repeated both audits with the same result.
- TypeScript, lint, formatting and production build passed.
- The unchanged unit/component suite passed 334 cases; the same three external-sample cases were explicitly skipped. The complete 337-case/status multiset matched the earlier run.
- All 44 fictional Chromium browser cases passed again after the upgrade.
- A fresh production review completed 46 scoped observations at 1440 × 900, 1920 × 1080 and 720 × 450. It covered both six-step guides, actual focus/return behavior, a neutral invented import and source reader, clear and refresh. No runtime errors or external requests were observed. These are review observations, not additional framework test cases.
- A separate clean install in the actual public checkout succeeded and again reported zero audit findings. Its node_modules is a real independent directory.

The CI workflow now runs both `npm audit` and `npm audit --omit=dev` immediately after `npm ci`. These are failure gates, not automatic dependency repair commands. Its source-only permissions and lack of deployment jobs are unchanged. Read the actual GitHub Actions run for remote results; local checks do not claim an unexecuted remote pass.

## Limits and retained notices

An audit is a point-in-time check of known advisories, not proof that software is vulnerability-free. The install still reports ESLint 9's support/deprecation notice and existing esbuild/fsevents install-hook policy notices. No hook permission or global tool setting was changed. The existing large-chunk build advisory remains. A broader lint-tool migration or performance change is outside this security correction.

Private research samples, private integration tests and private repository history remain excluded. No live Python execution, legal verification, source authentication, accessibility certification or public website deployment is implied. See [verification scope](VERIFICATION.md) for the application review boundaries.

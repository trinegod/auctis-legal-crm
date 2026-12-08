# Verification scope

Local checks on 8 December 2026 apply to this public frontend source. They use the invented Harborpoint example and neutral synthetic inputs; no private research snapshot was loaded for these tests. These results are separate from GitHub Actions, hosting and legal review.

| Check                               | Local result                                                                                                                        |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript, ESLint and Prettier     | Passed on the final source                                                                                                          |
| Production build                    | Passed; stored-snapshot connection disabled                                                                                         |
| Unit and component tests            | 334 passed, 3 optional sample cases skipped, 0 failed across 14 files                                                               |
| Fictional browser regression        | 44 passed, 0 skipped or failed in Chromium                                                                                          |
| Independent final production review | 46 scoped observations completed in Chromium 151 at 1440 × 900, 1920 × 1080 and 720 × 450; zero runtime errors or external requests |

The independent review covered all six steps of both guides, real keyboard focus and pointer reachability, return focus, the neutral imported fragment and its attribution, a rejected-party warning, and clear/refresh behavior. Its 46 recorded observations comprise 36 guide steps, six guide returns, three clear/refresh groups and one blocked-party reader group. These are review observations, not 46 additional automated test cases. The review confirmed the source and production files stayed unchanged during the journeys. Both README screenshots were captured from this production build and contain only the fictional example.

The 44-case fictional suite ran before two final editorial changes to import-entry wording and an explanatory source comment. Neither change affected executable logic. Static checks, the full unit suite, the production build and the independent synthetic-import/guide review ran after those changes.

## What is deliberately not tested here

Three optional unit cases require a separately authorized external sample: full-field raw fidelity, original structural totals and equivalent transport acquisition. They are skipped because no real sample is included or configured. The remaining parser, adapter, transport and component tests use invented inputs. Private integration suites, service tests, research files and historical evidence are omitted; their results are not counted as public passes.

The source-only workflow grants read access and runs checks. It has no Pages artifact, deployment job, environment or write permission. Publishing this branch does not update a hosted demonstration. GitHub Actions results should be read from the actual run after publication; local results do not predict its outcome.

The build emits an advisory for its approximately 521 kB minified JavaScript chunk (152 kB gzip) and removes two unrecognized pure-comment annotations from a dependency. The build succeeds. No new performance optimization or benchmark is claimed.

Browser-emulated layouts are bounded software evidence. Physical devices, dedicated screen readers, uncoached attorney feedback, substantive legal review and production security certification are separate work. This public review does not establish source authenticity or legal support. Other browsers and live backend operation are not established by these public-source results.

## Subsequent dependency correction

The original results above are retained as historical evidence. The later [developer-tool security follow-up](SECURITY_CHECKS.md) records clean installs, zero full/runtime audit findings, the repeated unchanged unit/browser suites and production review, and the new CI audit gates. The generated frontend remains byte-identical.

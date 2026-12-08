# Frontend architecture and boundaries

AUCTIS makes the reasoning representation inspectable: the question, conditions, relationships, propositions, supplied fragments and unresolved requests have distinct places in the interface. It is not a legal-answer chatbot.

## Two independent data modes

The fictional mode uses a normalized invented Harborpoint fixture. Its deterministic evaluator changes illustrative states under two explicit assumptions. Baseline comparison, undo/reset and Activity describe fictional input changes; they are not a legal audit trail.

The manual-import mode accepts only its supported JSON contract. The parser bounds input size, rejects malformed JSON and conflicting identities, validates references and preserves exact raw fields. The immutable normalized snapshot keeps canonical propositions separate from condition-level occurrences. Reading order and dependency edges remain distinct. Validation checks consistency; it does not authenticate a source, reviewer, doctrine or legal conclusion.

No saved-result file is included in the repository. The invented structural fixture under tests supports software regression and is not an opinion, research result or source authority. The frontend-owned provider and transport interfaces are not a claim that any external backend implements them. The public configuration compiles the stored-file connection flag to false and contains no service/proxy implementation.

## Inspection state and guidance

Selection, originating occurrence, route, source filters, graph/outline layout and inspector section form a bounded in-memory inspection history. Back restores context. Failed replacement preserves the accepted result; accepted replacement or clear discards obsolete state. The expanded Source Reader preserves fragments and attribution separately from the engine's proposition text.

WorkspaceGuide is reusable presentation. Each owner derives real destinations, saves the starting context and restores it when the guide ends. The guide is optional and nonmodal, with compact positioning, unavailable-target fallback, reduced-motion support and a focus-only action for the real highlighted section. Help and the Source Reader retain native modal focus behavior. No guide progress or private content is persisted.

## Module map

| Area                       | Responsibility                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------- |
| src/domain, src/data       | Fictional schemas, invented fixture, deterministic evaluation and bounded preferences |
| src/engine                 | Strict saved-result parsing, reference integrity and immutable normalized views       |
| src/providers              | Frontend-owned acquisition/fixture boundaries                                         |
| src/features/engine-import | Manual acquisition, inspection history, views, source reader and presentation         |
| src/components             | Shared shell, entry, Help, contextual guide and fictional inspector                   |
| src/state, src/views       | Fictional workspace state, navigation and views                                       |
| tests                      | Synthetic component/domain/parser/transport tests and fictional browser regression    |

## Trust and privacy

Source authenticity, proposition support, factual state and workflow status remain separate. A candidate mention is not verified support. Unknown attribution is not inferred; missing material stays absent. Source-case facts are not matter evidence. Exact supplied text is displayed as supplied, without inventing continuous quotations or authenticated pinpoints.

The app does not upload imported files, run Python, call a model or fetch opinions. The two fictional preference values are the only persisted product data. Imported files and inspection trails remain in memory and clear on refresh. The prototype has no production identity, access control, tenancy or privileged-data guarantees. Use fictional or explicitly authorized nonprivileged inputs only.

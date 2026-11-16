# Reasoning data contract

This prototype is an offline frontend with one synthetic fixture. No Python system, retrieval service, legal API, model, authentication system, or production database is connected. `FixtureReasoningProvider` implements a read-only interface using local data. The scenario evaluator is a separate pure demonstration function; it does not represent a capability of Rawley’s research prototype.

## Current modules

| Module                       | Responsibility                                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| `src/domain/schema.ts`       | Strict Zod contracts, legal-trust metadata, referential-integrity validation, immutable seed helper. |
| `src/data/fixture.ts`        | One synthetic Harborpoint matter; normalized display entities all refer to the same domain objects.  |
| `src/domain/evaluate.ts`     | Deterministic illustrative navigation logic and exact baseline comparison.                           |
| `src/domain/preferences.ts`  | Versioned, bounded local preference decoding; only two enumerated fictional choices are persisted.   |
| `src/domain/history.ts`      | Pure bounded undo/reset utility. No persisted legal record.                                          |
| `src/providers/reasoning.ts` | Validated read-only fixture provider.                                                                |

## Provider operations

```ts
interface ReasoningProvider {
  readonly mode: 'synthetic-fixture';
  getMatter(matterId: string): Promise<Matter>;
  getQuestionAnalysis(matterId: string, questionId: string): Promise<QuestionAnalysis>;
  getDecisionPath(matterId: string, questionId: string): Promise<DecisionPath>;
  getAuthorityDetails(authorityId: string): Promise<AuthorityDetails>;
}
```

The current `mode` and response discriminator intentionally permit only synthetic fixture data. A future adapter must introduce an explicit authenticated backend discriminator and a separate contract for actual client matters. It must not relabel live responses as fixture data or silently remove the demo safeguards. No URLs, authentication scheme, request format, or endpoint naming are assumed here.

Unknown IDs reject with an explicit error. A fixture supplied to the provider is schema-validated, checked for relationship integrity, and frozen before exposure. Async signatures make read-only replacement possible without placing network logic in visual components. Evaluation remains separate from retrieval.

## Interchange shape and invariants

The implemented `FixtureSchema` is the executable candidate interchange format:

```ts
{
  schemaVersion: 1,
  provider: 'synthetic-fixture',
  matter, questions, issues, conditions, branches, arguments,
  evidence, authorities, passages, propositions, edges, scenarios,
  assessment
}
```

Each visible entity has a stable ID, discriminated kind, title, summary, explanation, provenance, and explicit related/source/evidence/argument/question IDs. The normalized `entitiesById` index preserves identity between graph, decision path, source details, and inspector. A source link cannot refer to a missing entity or an incompatible type. Duplicate IDs are rejected, including collisions with graph edges or scenarios. A passage must belong to the authority listing it.

MFW-related and Corwin-related exploration are separate branches. No edge links them into a mandatory universal sequence. The demonstration’s five conditions concern control, disclosure, voting, committee independence, and process protections/timing. They are an incomplete UX model, not validated doctrine. Governing-law timing is recorded separately from fixture update timing.

## Provenance and source review

Source authenticity, attribution, proposition support, and applicable-law review are separate decisions:

- `Authority.sourceTextVerified` requires a source URL and explicit review metadata before it may be true. An unverified authority cannot carry verified provenance.
- `SourcePassage` supports actual text, original speaker, quoted speaker, quoted court, offsets, precise location, source URL, and review metadata. No fixture passage contains text or a pinpoint. Unverified passages cannot carry verified provenance or precise pinpoints. Authenticated passage text requires an actual text value, source URL, and review metadata; a claim of human-verified attribution additionally requires the original speaker.
- `Proposition.propositionSupportValidated` is independent of source authenticity. It requires human support-review metadata and `reviewState: 'human-reviewed'`. A text match alone does not establish legal support, quotation ownership, completeness, or legal correctness.
- `Matter.fictionalTransactionDate`, `Matter.governingLawAsOf`, and `doctrineReviewStatus` preserve timing and the absence of a legal-rule review. The fixture defaults to unreviewed as of its fictional 20 October 2026 transaction date.

These are validation guards on representations, not an authentication service. Software cannot prove that a supplied source or reviewer is genuine merely because fields are populated. The future service must provide trustworthy retrieval provenance and qualified human review workflows, and retain the distinction between source verification and legal support validation. Zero default authorities are verified.

## Local scenario contract

```ts
type ScenarioInputs = {
  controllerStatus: 'unknown' | 'assumed_controller' | 'assumed_noncontroller';
  materialDisclosureEvidence: 'unknown' | 'synthetic_adverse' | 'synthetic_complete';
};
```

`evaluateScenario(inputs)` returns `states`, `assessment`, `impactedIds`, `openQuestionIds`, and `changes`. It validates inputs, copies its output, and never mutates the frozen baseline. The same input yields the same output. A change contains the input field, readable before/after values, explanation, and IDs affected by that change in the current scenario. `impactedIds` compares the complete current result with the immutable baseline.

All nine supported combinations retain `assessment.status: 'undetermined'`. A complete fictional packet does not establish legally adequate disclosure. A control assumption changes branch availability, without establishing control as a real fact or doctrine applicability. Vote evidence and applicable law always remain unreviewed. All five factual/legal open questions remain visible: fictional assumptions cannot verify underlying records.

Storage uses `auctis.demo.preferences.v1`, with exactly `{ version: 1, inputs }`. Invalid JSON, unsupported versions, missing fields, unexpected freeform content, and oversized payloads fall back to the original baseline. Helpers handle inaccessible or quota-limited storage without turning preference failure into a legal conclusion. No text entry, client material, sources, session activity, or review history is persisted by this contract.

## Decisions required before real integration

1. Agree with Rawley on the actual Python payload, retrieval operations, version negotiation, and error semantics using a sanitized example response.
2. Define matter ownership, authorization, client-data protections, retention, audit access, and authenticated reviewer identity before accepting real facts.
3. Establish authenticated source retrieval, passage ownership, citation precision, proposition-support review, and applicable-law review with a qualified Delaware-law practitioner.
4. Define cancellation, loading, empty, partial, stale, and failed response handling. No backend failure should silently become synthetic or legally definitive content.
5. Add an explicit live-provider mode and a separately validated live-matter schema. Keep fixture and service behavior visibly distinguishable.
6. Confirm whether the backend has any scenario capability. The local two-toggle demonstration provides no evidence that it does; do not route its assumptions into a real service without a separate agreed contract.

Frontend engineering QA validates these contracts and their representation. It does not validate Delaware-law accuracy. The public demonstration is limited to clearly labeled hypothetical UX exploration. It must not be used for client matters or substantive legal decisions.

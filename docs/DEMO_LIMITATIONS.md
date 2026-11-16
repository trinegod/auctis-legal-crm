# Auctis prototype limitations

This public desktop demonstration explores how an attorney could inspect a legal question, navigate supporting and opposing reasoning, and compare fictional assumptions. It is a product and interaction prototype for UX feedback. Public availability does not establish a legal result or production readiness.

## Fictional matter and conditional behavior

Harborpoint Acquisition is a hypothetical demonstration matter. Its names, facts, evidence descriptions, arguments, questions, dates, and assessments are synthetic. Scenario controls change explicit fictional assumptions; they do not record established facts or evaluate a real transaction.

The scenario evaluator is deterministic frontend logic written for this demonstration. Its rules are illustrative, incomplete, and unreviewed. A status change means the display changed under an assumption. It does not mean a legal doctrine applies, a condition is legally satisfied, or an attorney should act on a result. Unresolved predicates continue to prevent a resolved legal assessment.

Controller-related/MFW concepts and non-controller/Corwin concepts appear as distinct conditional branches. Neither branch is presented as an exhaustive statement of law. The prototype does not assert that MFW protections are universally required before Corwin can be considered. Branch availability is an invitation for attorney evaluation, not a legal conclusion.

## Sources, quotations, and legal support

The example has **zero verified authorities**. Named doctrine or authority concepts are illustrative references with unverified source text. Their names and labels are not authenticated legal source material.

No verified source passage is attached to the demonstration authorities. Source authenticity and proposition support are separate review questions:

1. **Source-text authenticity:** Is the exact text present in an authenticated source at the recorded location, and is its speaker/quotation ownership known?
2. **Proposition-support validation:** Has a qualified human reviewed whether that text supports this particular proposition, including completeness, context, contrary authority, and applicability?

A text match, source URL, citation-looking string, or successful schema check cannot answer the second question. An original opinion author, a quoted court or speaker, and a cited authority must remain distinguishable. Unknown attribution stays unknown. Missing passages must not be filled with invented judicial language or fabricated pinpoint citations.

The interface records a fictional transaction date and a governing-law-as-of date. These are context fields, not confirmations that the legal rules were reviewed as of those dates. The default doctrine status is **Legal-rule validity unreviewed**.

## Human review boundary

Persistent labels identify **Hypothetical demo data** and **Provisional — attorney review required**. No numeric confidence or predicted legal success rate is supported.

This prototype may be used to evaluate the reasoning workspace and interactions, with these limitations explained. Any claim of substantive Delaware-law accuracy requires review by a qualified Delaware-law practitioner of the doctrine, authentic primary sources, attribution, timing, and case-specific applicability. Engineering, accessibility, browser, and agent review are not that legal review. This prototype is not legal advice.

## System and privacy boundary

The app uses bundled synthetic fixtures. It is not connected to Auctis's separate Python research prototype, a model, judicial retrieval, legal search, a docket system, or a production case database. A future provider contract is an integration proposal, not a functioning service or a promise about backend capabilities.

The prototype is not a protected attorney-client workspace. Do not enter real client information, privileged facts, private case documents, credentials, or personal data. It provides no production authentication, access control, tenancy, collaboration, or privileged-data safeguards. Harmless scenario preferences may be stored locally in the browser; this is not a durable review record or an audit system.

The application adds no client uploads, legal research calls, analytics, or external sharing. The public website is served by GitHub Pages, so loading it uses the hosting service; the app itself performs scenario evaluation locally. The separately packaged offline version can run from disk without a development server. Browser verification and its limits are recorded in the QA report. Neither distribution provides a protected client workspace.

## Deliberately deferred

- Verified primary opinions, source ingestion, quotation attribution workflow, and qualified practitioner validation.
- Integration with the existing Python system, its actual schema, and its operating guarantees.
- Production case records, authentication, permissions, durable revisions, and collaboration.
- Arbitrary legal questions, factual uploads, AI-generated legal answers, and real legal conclusions.
- A fully designed tablet/mobile product and physical-device validation.

Read `QA_REPORT.md` for executed checks and remaining limitations. A check that was not executed must not be represented as passed.

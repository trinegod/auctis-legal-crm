import { baselineInputs } from '../domain/inputs';
import {
  deepFreeze,
  getFixtureEntities,
  validateFixture,
  type DisplayEntity,
  type Fixture,
} from '../domain/schema';

type DisplayLinks = Pick<
  DisplayEntity,
  | 'relatedIds'
  | 'sourceIds'
  | 'provenance'
  | 'supportingIds'
  | 'underminingIds'
  | 'evidenceIds'
  | 'questionIds'
>;
function item(
  id: string,
  title: string,
  summary: string,
  explanation: string,
  links: Partial<DisplayLinks> = {},
) {
  return {
    id,
    title,
    summary,
    explanation,
    relatedIds: [],
    sourceIds: [],
    provenance: 'synthetic-demo' as const,
    supportingIds: [],
    underminingIds: [],
    evidenceIds: [],
    questionIds: [],
    ...links,
  };
}
const noPassage =
  'No verified source passage attached. Obtain an authenticated primary opinion, identify its author and any quoted speaker, verify the source location, and obtain qualified Delaware-law practitioner review of the proposed legal support.';
const matterId = 'matter_harborpoint';
const issueId = 'issue_standard_review';
const assessmentId = 'assessment_standard_review';
const question = (
  id: string,
  title: string,
  summary: string,
  explanation: string,
  links: Partial<DisplayLinks> = {},
) => ({
  ...item(id, title, summary, explanation, links),
  kind: 'open-question' as const,
  matterId,
  questionText: title,
  assessmentId,
});

const fixtureInput: Fixture = {
  schemaVersion: 1,
  provider: 'synthetic-fixture',
  matter: {
    ...item(
      matterId,
      'Harborpoint Acquisition',
      'Special Committee Review · Hypothetical',
      'A wholly fictional acquisition of Harborpoint Systems by Alder Quay Holdings. A special committee has been announced, but its mandate, independence, voting record, and disclosure record are not established. No client records or authentic court texts are included.',
      {
        relatedIds: ['question_standard_review', issueId],
        questionIds: ['question_controller', 'question_missing_disclosure', 'question_vote'],
      },
    ),
    kind: 'matter',
    fictional: true,
    jurisdiction: 'Delaware · illustrative scope',
    fictionalTransactionDate: '2026-10-20',
    governingLawAsOf: '2026-10-20',
    doctrineReviewStatus: 'unreviewed',
    updatedAt: '2026-11-15T12:00:00Z',
  },
  questions: [
    {
      ...item(
        'question_standard_review',
        'What could change the standard of review?',
        'What unresolved facts and doctrinal paths affect the potential standard-of-review analysis?',
        'Inspect the factual assumptions, distinct doctrine branches, and missing legal support before drawing a conclusion. This is a bounded illustration of reasoning navigation, not an evaluation of Delaware law.',
        {
          relatedIds: [assessmentId, 'cond_controller_status', 'cond_disclosure_adequacy'],
          questionIds: [
            'question_controller',
            'question_missing_disclosure',
            'question_vote',
            'question_rule_validity',
          ],
        },
      ),
      kind: 'question',
      matterId,
      questionText:
        'What unresolved facts and doctrinal paths affect the potential standard-of-review analysis?',
      assessmentId,
    },
    question(
      'question_controller',
      'Who may exercise control?',
      'Ownership and practical influence remain unresolved.',
      'What would authentic ownership records, voting arrangements, and the transaction context establish? Changing the scenario merely assumes an answer; it does not answer this factual question.',
      {
        relatedIds: ['cond_controller_status', 'evidence_controller'],
        evidenceIds: ['evidence_controller'],
      },
    ),
    question(
      'question_missing_disclosure',
      'What disclosure evidence is missing?',
      'Advisor relationships and the full disclosure record need review.',
      'What advisor relationships, compensation terms, or other information may be material in context, and what was actually disclosed? The fixture supplies no authentic disclosure document or legal materiality determination.',
      {
        relatedIds: [
          'cond_disclosure_adequacy',
          'arg_disclosure_vulnerability',
          'evidence_disclosure',
        ],
        sourceIds: ['authority_disclosure'],
        evidenceIds: ['evidence_disclosure'],
      },
    ),
    question(
      'question_vote',
      'What would the vote record establish?',
      'The vote, voter eligibility, and coercion context are not established.',
      'Obtain the actual voting record and relevant transaction context for attorney evaluation. The disclosure toggle does not answer this separate question.',
      {
        relatedIds: ['cond_stockholder_vote', 'branch_corwin_candidate', 'evidence_vote'],
        evidenceIds: ['evidence_vote'],
      },
    ),
    question(
      'question_committee',
      'Was the committee independent and empowered?',
      'Mandate, process, and timing remain undocumented.',
      'An announced committee is not proof of independence, empowerment, timing, or an adequate process. Authentic minutes and related records would be needed; their legal significance needs separate review.',
      {
        relatedIds: ['cond_committee_independence', 'cond_dual_protections', 'evidence_committee'],
        evidenceIds: ['evidence_committee'],
      },
    ),
    question(
      'question_rule_validity',
      'Has the applicable law been reviewed?',
      'No practitioner has validated the fixture rules as of the fictional transaction date.',
      'A qualified Delaware-law practitioner must determine the relevance of statutes, changes in law, decisions, timing, and case-specific predicates as of 20 October 2026. The MFW and Corwin labels are unverified concepts, not a complete or current legal framework.',
      {
        relatedIds: ['authority_mfw', 'authority_corwin', 'authority_disclosure'],
        sourceIds: ['authority_mfw', 'authority_corwin', 'authority_disclosure'],
      },
    ),
  ],
  issues: [
    {
      ...item(
        issueId,
        'Potential standard of review',
        'Identify the questions that matter before evaluating a doctrine.',
        'The interface separates controller-focused and non-controller-focused exploration. It does not encode an exhaustive or practitioner-approved doctrinal test.',
        {
          relatedIds: ['branch_mfw_review', 'branch_corwin_candidate', assessmentId],
          questionIds: ['question_rule_validity'],
        },
      ),
      kind: 'issue',
      description:
        'A hypothetical transaction raises unresolved applicability, process, disclosure, and voting questions.',
      applicability: 'unresolved',
      doctrineReviewStatus: 'unreviewed',
    },
  ],
  conditions: [
    {
      ...item(
        'cond_controller_status',
        'Controller status',
        'Unresolved ownership and influence.',
        'This input changes which analytical branch is available for exploration. The scenario control is a fictional assumption and does not establish controller status as a legal or factual matter.',
        {
          relatedIds: ['branch_mfw_review', 'branch_corwin_candidate', 'arg_controller_ambiguity'],
          underminingIds: ['arg_controller_ambiguity'],
          evidenceIds: ['evidence_controller'],
          sourceIds: ['authority_mfw', 'authority_corwin'],
          questionIds: ['question_controller'],
        },
      ),
      kind: 'condition',
      issueId,
      state: 'unresolved',
      dependencies: ['evidence_controller'],
    },
    {
      ...item(
        'cond_disclosure_adequacy',
        'Disclosure adequacy',
        'Review disclosure evidence and its legal adequacy.',
        'A synthetic disclosure input changes the reason for review. Even an assumed complete packet does not determine whether all material facts were disclosed or whether a legal doctrine applies.',
        {
          relatedIds: [
            'arg_disclosure_vulnerability',
            'arg_disclosure_completeness',
            'branch_corwin_candidate',
          ],
          supportingIds: ['arg_disclosure_completeness'],
          underminingIds: ['arg_disclosure_vulnerability'],
          evidenceIds: ['evidence_disclosure'],
          sourceIds: ['authority_disclosure', 'authority_corwin'],
          questionIds: ['question_missing_disclosure'],
        },
      ),
      kind: 'condition',
      issueId,
      state: 'unresolved',
      dependencies: ['evidence_disclosure'],
    },
    {
      ...item(
        'cond_stockholder_vote',
        'Stockholder vote',
        'Voting record and context are unresolved.',
        'No authentic voting record or coercion context has been supplied. This independent unresolved predicate continues to block a conclusion under every scenario in this demonstration.',
        {
          relatedIds: ['branch_corwin_candidate', 'cond_dual_protections'],
          evidenceIds: ['evidence_vote'],
          sourceIds: ['authority_corwin', 'authority_mfw'],
          questionIds: ['question_vote'],
        },
      ),
      kind: 'condition',
      issueId,
      state: 'unresolved',
      dependencies: ['evidence_vote'],
    },
    {
      ...item(
        'cond_committee_independence',
        'Committee independence',
        'Formation is alleged; independence is not established.',
        'The synthetic matter note records an announced committee. Its membership, mandate, negotiating powers, and process have not been substantiated. Committee formation alone is not a legal finding.',
        {
          relatedIds: ['arg_committee_process', 'branch_mfw_review'],
          supportingIds: ['arg_committee_process'],
          evidenceIds: ['evidence_committee'],
          sourceIds: ['authority_mfw'],
          questionIds: ['question_committee'],
        },
      ),
      kind: 'condition',
      issueId,
      state: 'unresolved',
      dependencies: ['evidence_committee'],
    },
    {
      ...item(
        'cond_dual_protections',
        'Process protections & timing',
        'Committee and voting protections need separate review.',
        'The controller-focused branch groups process and timing questions for review. This grouping is illustrative: it does not assert the content, sufficiency, or current validity of any legal test.',
        {
          relatedIds: ['cond_committee_independence', 'cond_stockholder_vote', 'branch_mfw_review'],
          evidenceIds: ['evidence_committee', 'evidence_vote'],
          sourceIds: ['authority_mfw'],
          questionIds: ['question_committee', 'question_vote', 'question_rule_validity'],
        },
      ),
      kind: 'condition',
      issueId,
      state: 'unresolved',
      dependencies: ['cond_committee_independence', 'cond_stockholder_vote'],
    },
  ],
  branches: [
    {
      ...item(
        'branch_mfw_review',
        'MFW-related review',
        'Controller-focused conceptual branch.',
        'Explore the controller-focused process questions under a fictional controller assumption. This branch does not have to succeed or fail before a non-controller branch can be explored; applicability and current law require human review.',
        {
          relatedIds: [
            'cond_controller_status',
            'cond_committee_independence',
            'cond_dual_protections',
          ],
          sourceIds: ['authority_mfw'],
          questionIds: ['question_controller', 'question_committee', 'question_rule_validity'],
        },
      ),
      kind: 'branch',
      issueId,
      doctrine: 'MFW',
      conditionIds: [
        'cond_controller_status',
        'cond_committee_independence',
        'cond_dual_protections',
      ],
      applicability: 'unresolved',
    },
    {
      ...item(
        'branch_corwin_candidate',
        'Corwin-related review',
        'Non-controller-focused conceptual branch.',
        'Explore disclosure and vote questions under a fictional non-controller assumption. Candidate means available for attorney evaluation, never that Corwin legally applies. Other legal and factual predicates remain unreviewed.',
        {
          relatedIds: [
            'cond_controller_status',
            'cond_disclosure_adequacy',
            'cond_stockholder_vote',
          ],
          sourceIds: ['authority_corwin', 'authority_disclosure'],
          questionIds: [
            'question_controller',
            'question_missing_disclosure',
            'question_vote',
            'question_rule_validity',
          ],
        },
      ),
      kind: 'branch',
      issueId,
      doctrine: 'Corwin',
      conditionIds: ['cond_controller_status', 'cond_disclosure_adequacy', 'cond_stockholder_vote'],
      applicability: 'unresolved',
    },
  ],
  arguments: [
    {
      ...item(
        'arg_disclosure_vulnerability',
        'Disclosure vulnerability',
        'Potential omissions may require closer review.',
        'A hypothetical advisor conflict could raise a disclosure question. The baseline does not establish an omission, materiality, or legal consequence. An adverse synthetic input raises the concern without proving it.',
        {
          relatedIds: [
            'cond_disclosure_adequacy',
            'prop_disclosure',
            'arg_disclosure_completeness',
          ],
          sourceIds: ['authority_disclosure'],
          evidenceIds: ['evidence_disclosure'],
          questionIds: ['question_missing_disclosure'],
        },
      ),
      kind: 'argument',
      stance: 'undermines',
      label: 'Challenges disclosure adequacy',
      propositionIds: ['prop_disclosure'],
      conditionIds: ['cond_disclosure_adequacy'],
    },
    {
      ...item(
        'arg_disclosure_completeness',
        'Disclosure completeness',
        'An assumed complete packet offers a competing hypothesis.',
        'If a fictional complete packet is assumed, the navigation model makes this supporting hypothesis available. Completeness of a packet is distinct from legal adequacy, materiality, or source authenticity.',
        {
          relatedIds: [
            'cond_disclosure_adequacy',
            'prop_disclosure',
            'arg_disclosure_vulnerability',
          ],
          sourceIds: ['authority_disclosure', 'authority_corwin'],
          evidenceIds: ['evidence_disclosure'],
          questionIds: ['question_missing_disclosure'],
        },
      ),
      kind: 'argument',
      stance: 'supports',
      label: 'Supports a disclosure hypothesis',
      propositionIds: ['prop_disclosure'],
      conditionIds: ['cond_disclosure_adequacy'],
    },
    {
      ...item(
        'arg_committee_process',
        'Committee process',
        'An announced committee gives a process question a starting point.',
        'The synthetic announcement supports investigating a committee process, not finding that committee independence or any legal protection has been established.',
        {
          relatedIds: ['cond_committee_independence', 'prop_committee', 'branch_mfw_review'],
          sourceIds: ['authority_mfw'],
          evidenceIds: ['evidence_committee'],
          questionIds: ['question_committee'],
        },
      ),
      kind: 'argument',
      stance: 'supports',
      label: 'Supports process investigation',
      propositionIds: ['prop_committee'],
      conditionIds: ['cond_committee_independence'],
    },
    {
      ...item(
        'arg_controller_ambiguity',
        'Unresolved control',
        'Uncertain influence prevents a settled analytical route.',
        'The synthetic ownership note is incomplete. A scenario assumption lets the user explore one route while leaving the actual control question unanswered.',
        {
          relatedIds: [
            'cond_controller_status',
            'prop_branch_applicability',
            'branch_mfw_review',
            'branch_corwin_candidate',
          ],
          sourceIds: ['authority_mfw', 'authority_corwin'],
          evidenceIds: ['evidence_controller'],
          questionIds: ['question_controller'],
        },
      ),
      kind: 'argument',
      stance: 'qualifies',
      label: 'Qualifies branch applicability',
      propositionIds: ['prop_branch_applicability'],
      conditionIds: ['cond_controller_status'],
    },
  ],
  evidence: [
    {
      ...item(
        'evidence_controller',
        'Fictional ownership note',
        'A significant investor may exercise influence.',
        'Synthetic matter setup only. No ownership register, voting agreement, or authentic transaction record is present.',
        {
          relatedIds: ['cond_controller_status', 'arg_controller_ambiguity'],
          questionIds: ['question_controller'],
        },
      ),
      kind: 'evidence',
      factStatus: 'synthetic-allegation',
      text: 'Fictional setup: an investor may exercise influence; ownership and practical control are intentionally unresolved.',
    },
    {
      ...item(
        'evidence_disclosure',
        'Fictional advisor disclosure note',
        'The record of advisor relationships is incomplete.',
        'This scenario input represents an invented disclosure-evidence assumption. No proxy, advisor agreement, or real disclosure packet is attached.',
        {
          relatedIds: [
            'cond_disclosure_adequacy',
            'arg_disclosure_vulnerability',
            'arg_disclosure_completeness',
          ],
          questionIds: ['question_missing_disclosure'],
        },
      ),
      kind: 'evidence',
      factStatus: 'synthetic-assumption',
      text: 'Fictional setup: disclosure evidence is unknown until the user chooses a synthetic scenario assumption.',
    },
    {
      ...item(
        'evidence_vote',
        'Missing vote record',
        'No vote record is attached.',
        'A placeholder for absent evidence, not an allegation that any particular vote occurred.',
        {
          relatedIds: ['cond_stockholder_vote'],
          provenance: 'missing',
          questionIds: ['question_vote'],
        },
      ),
      kind: 'evidence',
      factStatus: 'missing',
      text: 'No real or synthetic completed voting record has been supplied.',
    },
    {
      ...item(
        'evidence_committee',
        'Fictional committee announcement',
        'The scenario assumes a committee was announced.',
        'An invented announcement is the sole process premise. It does not establish committee independence, empowerment, timing, or performance.',
        {
          relatedIds: ['cond_committee_independence', 'arg_committee_process'],
          questionIds: ['question_committee'],
        },
      ),
      kind: 'evidence',
      factStatus: 'synthetic-allegation',
      text: 'Fictional setup: Harborpoint announced a special committee; its mandate and process remain undocumented.',
    },
  ],
  authorities: [
    {
      ...item(
        'authority_mfw',
        'MFW · conceptual reference',
        'Illustrative reference — source text not verified.',
        noPassage,
        {
          relatedIds: ['branch_mfw_review', 'prop_committee', 'passage_mfw_missing'],
          provenance: 'illustrative-unverified',
          questionIds: ['question_rule_validity'],
        },
      ),
      kind: 'authority',
      displayName: 'MFW-related doctrine concept',
      citationLabel: 'Conceptual label only · no authenticated citation',
      sourceTextVerified: false,
      passageIds: ['passage_mfw_missing'],
    },
    {
      ...item(
        'authority_corwin',
        'Corwin · conceptual reference',
        'Illustrative reference — source text not verified.',
        noPassage,
        {
          relatedIds: [
            'branch_corwin_candidate',
            'prop_branch_applicability',
            'passage_corwin_missing',
          ],
          provenance: 'illustrative-unverified',
          questionIds: ['question_rule_validity'],
        },
      ),
      kind: 'authority',
      displayName: 'Corwin-related doctrine concept',
      citationLabel: 'Conceptual label only · no authenticated citation',
      sourceTextVerified: false,
      passageIds: ['passage_corwin_missing'],
    },
    {
      ...item(
        'authority_disclosure',
        'Disclosure · conceptual reference',
        'Illustrative reference — source text not verified.',
        noPassage,
        {
          relatedIds: ['cond_disclosure_adequacy', 'prop_disclosure', 'passage_disclosure_missing'],
          provenance: 'illustrative-unverified',
          questionIds: ['question_rule_validity'],
        },
      ),
      kind: 'authority',
      displayName: 'Material disclosure and advisor-conflict concept',
      citationLabel: 'Conceptual label only · no authenticated citation',
      sourceTextVerified: false,
      passageIds: ['passage_disclosure_missing'],
    },
  ],
  passages: [
    {
      ...item(
        'passage_mfw_missing',
        'MFW source passage unavailable',
        'No verified source passage attached.',
        noPassage,
        { relatedIds: ['authority_mfw'], provenance: 'missing' },
      ),
      kind: 'passage',
      authorityId: 'authority_mfw',
      attributionStatus: 'unknown',
      sourceTextVerified: false,
    },
    {
      ...item(
        'passage_corwin_missing',
        'Corwin source passage unavailable',
        'No verified source passage attached.',
        noPassage,
        { relatedIds: ['authority_corwin'], provenance: 'missing' },
      ),
      kind: 'passage',
      authorityId: 'authority_corwin',
      attributionStatus: 'unknown',
      sourceTextVerified: false,
    },
    {
      ...item(
        'passage_disclosure_missing',
        'Disclosure source passage unavailable',
        'No verified source passage attached.',
        noPassage,
        { relatedIds: ['authority_disclosure'], provenance: 'missing' },
      ),
      kind: 'passage',
      authorityId: 'authority_disclosure',
      attributionStatus: 'unknown',
      sourceTextVerified: false,
    },
  ],
  propositions: [
    {
      ...item(
        'prop_branch_applicability',
        'Branch applicability is unresolved',
        'A factual assumption is not a legal applicability finding.',
        'Illustrative proposition: different control assumptions expose different questions for review. It is not a complete statement of governing law.',
        {
          relatedIds: ['cond_controller_status', 'branch_mfw_review', 'branch_corwin_candidate'],
          sourceIds: ['authority_mfw', 'authority_corwin'],
          underminingIds: ['arg_controller_ambiguity'],
          questionIds: ['question_controller', 'question_rule_validity'],
        },
      ),
      kind: 'proposition',
      claim:
        'In this navigation demonstration, controller assumptions determine which conceptual branch is explored.',
      sources: ['authority_mfw', 'authority_corwin'],
      supportLinks: ['arg_controller_ambiguity'],
      propositionSupportValidated: false,
      propositionCompleteness: 'incomplete',
      reviewState: 'unreviewed',
    },
    {
      ...item(
        'prop_disclosure',
        'Disclosure needs factual and legal review',
        'Packet completeness and legal adequacy are separate questions.',
        'This bounded demonstration identifies a review question without claiming what disclosure law requires in any real transaction.',
        {
          relatedIds: [
            'cond_disclosure_adequacy',
            'arg_disclosure_vulnerability',
            'arg_disclosure_completeness',
          ],
          sourceIds: ['authority_disclosure', 'authority_corwin'],
          supportingIds: ['arg_disclosure_completeness'],
          underminingIds: ['arg_disclosure_vulnerability'],
          evidenceIds: ['evidence_disclosure'],
          questionIds: ['question_missing_disclosure'],
        },
      ),
      kind: 'proposition',
      claim:
        'The synthetic disclosure assumptions change the evidence question without validating a legal result.',
      sources: ['authority_disclosure', 'authority_corwin'],
      supportLinks: ['arg_disclosure_completeness', 'arg_disclosure_vulnerability'],
      propositionSupportValidated: false,
      propositionCompleteness: 'incomplete',
      reviewState: 'unreviewed',
    },
    {
      ...item(
        'prop_committee',
        'Committee formation is only a starting premise',
        'Process and independence remain to be established.',
        'The synthetic announcement invites investigation; it does not substantiate independence or a legally sufficient process.',
        {
          relatedIds: ['cond_committee_independence', 'arg_committee_process'],
          sourceIds: ['authority_mfw'],
          supportingIds: ['arg_committee_process'],
          evidenceIds: ['evidence_committee'],
          questionIds: ['question_committee'],
        },
      ),
      kind: 'proposition',
      claim:
        'A fictional committee announcement does not establish the unreviewed process predicates.',
      sources: ['authority_mfw'],
      supportLinks: ['arg_committee_process', 'evidence_committee'],
      propositionSupportValidated: false,
      propositionCompleteness: 'incomplete',
      reviewState: 'unreviewed',
    },
  ],
  edges: [
    {
      id: 'edge_review_control',
      fromId: assessmentId,
      toId: 'cond_controller_status',
      relationship: 'depends-on',
      illustrative: true,
    },
    {
      id: 'edge_review_disclosure',
      fromId: assessmentId,
      toId: 'cond_disclosure_adequacy',
      relationship: 'depends-on',
      illustrative: true,
    },
    {
      id: 'edge_review_vote',
      fromId: assessmentId,
      toId: 'cond_stockholder_vote',
      relationship: 'depends-on',
      illustrative: true,
    },
    {
      id: 'edge_control_mfw',
      fromId: 'cond_controller_status',
      toId: 'branch_mfw_review',
      relationship: 'raises',
      gatingRule: 'controller-assumption',
      illustrative: true,
    },
    {
      id: 'edge_control_corwin',
      fromId: 'cond_controller_status',
      toId: 'branch_corwin_candidate',
      relationship: 'raises',
      gatingRule: 'noncontroller-assumption',
      illustrative: true,
    },
    {
      id: 'edge_mfw_committee',
      fromId: 'branch_mfw_review',
      toId: 'cond_committee_independence',
      relationship: 'depends-on',
      illustrative: true,
    },
    {
      id: 'edge_mfw_protections',
      fromId: 'branch_mfw_review',
      toId: 'cond_dual_protections',
      relationship: 'depends-on',
      illustrative: true,
    },
    {
      id: 'edge_corwin_disclosure',
      fromId: 'branch_corwin_candidate',
      toId: 'cond_disclosure_adequacy',
      relationship: 'depends-on',
      illustrative: true,
    },
    {
      id: 'edge_corwin_vote',
      fromId: 'branch_corwin_candidate',
      toId: 'cond_stockholder_vote',
      relationship: 'depends-on',
      illustrative: true,
    },
    {
      id: 'edge_disclosure_challenge',
      fromId: 'arg_disclosure_vulnerability',
      toId: 'cond_disclosure_adequacy',
      relationship: 'undermines',
      gatingRule: 'disclosure-input',
      illustrative: true,
    },
    {
      id: 'edge_disclosure_support',
      fromId: 'arg_disclosure_completeness',
      toId: 'cond_disclosure_adequacy',
      relationship: 'supports',
      gatingRule: 'disclosure-input',
      illustrative: true,
    },
    {
      id: 'edge_committee_support',
      fromId: 'arg_committee_process',
      toId: 'cond_committee_independence',
      relationship: 'supports',
      illustrative: true,
    },
    {
      id: 'edge_control_uncertainty',
      fromId: 'arg_controller_ambiguity',
      toId: 'cond_controller_status',
      relationship: 'qualifies',
      illustrative: true,
    },
    {
      id: 'edge_disclosure_source',
      fromId: 'prop_disclosure',
      toId: 'authority_disclosure',
      relationship: 'references',
      illustrative: true,
    },
  ],
  scenarios: [
    {
      id: 'scenario_baseline',
      title: 'Baseline',
      base: baselineInputs,
      factOverrides: {},
      selectedAt: null,
    },
    {
      id: 'scenario_adverse',
      title: 'Adverse disclosure',
      base: baselineInputs,
      factOverrides: { materialDisclosureEvidence: 'synthetic_adverse' },
      selectedAt: null,
    },
    {
      id: 'scenario_alternate',
      title: 'Alternate branch',
      base: baselineInputs,
      factOverrides: {
        controllerStatus: 'assumed_noncontroller',
        materialDisclosureEvidence: 'synthetic_complete',
      },
      selectedAt: null,
    },
  ],
  assessment: {
    ...item(
      assessmentId,
      'Provisional assessment',
      'Undetermined — material conditions remain unresolved.',
      'Controller status, disclosure evidence, voting context, and applicable law remain unreviewed. The demonstration cannot establish a standard of review or that any doctrine applies.',
      {
        relatedIds: [
          'cond_controller_status',
          'cond_disclosure_adequacy',
          'cond_stockholder_vote',
          'branch_mfw_review',
          'branch_corwin_candidate',
        ],
        sourceIds: ['authority_mfw', 'authority_corwin', 'authority_disclosure'],
        questionIds: [
          'question_controller',
          'question_missing_disclosure',
          'question_vote',
          'question_rule_validity',
        ],
      },
    ),
    kind: 'assessment',
    headline: 'Undetermined — material conditions remain unresolved',
    status: 'undetermined',
    unresolvedReasonIds: [
      'cond_controller_status',
      'cond_disclosure_adequacy',
      'cond_stockholder_vote',
      'question_rule_validity',
    ],
  },
};

export const fixture = deepFreeze(validateFixture(fixtureInput));
export const entitiesById: Readonly<Record<string, DisplayEntity>> = deepFreeze(
  Object.fromEntries(getFixtureEntities(fixture).map((entity) => [entity.id, entity])),
);
export const workspaceNodeIds = deepFreeze([
  assessmentId,
  'cond_controller_status',
  'cond_disclosure_adequacy',
  'cond_stockholder_vote',
  'arg_controller_ambiguity',
  'arg_disclosure_completeness',
  'arg_disclosure_vulnerability',
]);
export const decisionNodeIds = deepFreeze([
  'cond_controller_status',
  'branch_mfw_review',
  'branch_corwin_candidate',
  'cond_committee_independence',
  'cond_dual_protections',
  'cond_disclosure_adequacy',
  'cond_stockholder_vote',
]);
export const argumentIds = deepFreeze(fixture.arguments.map((entity) => entity.id));
export const authorityIds = deepFreeze(fixture.authorities.map((entity) => entity.id));
export const questionIds = deepFreeze(
  fixture.questions.filter((entity) => entity.kind === 'open-question').map((entity) => entity.id),
);
export const provenanceLabels = {
  'synthetic-demo': 'Synthetic demo',
  'illustrative-unverified': 'Illustrative · unverified',
  'verified-primary': 'Verified primary source',
  'verified-secondary': 'Verified secondary source',
  'user-provided-unverified': 'User supplied · unverified',
  missing: 'Source absent',
} as const;
export { baselineInputs };

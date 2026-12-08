import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  parseEngineResult,
  parseEngineText,
  type EngineSnapshot,
  type RawEngineProposition,
  type RawEngineResult,
} from '../src/engine';

/** Invented structural input; no real case, passage, question or imported identifier. */
function fidelityFixture(): RawEngineResult {
  const ids = ['fictional-a', 'fictional-b', 'fictional-c', 'fictional-d', 'fictional-result'];
  const prerequisites = ids.slice(0, 4);
  const requests = [
    'Invented terms.',
    'Invented voting record.',
    'Invented notice.',
    'Invented choice.',
  ];
  const doctrine = 'fictional-review';
  const authority = 'Invented source-case label';
  const sectionNames = ['Short Answer', 'Rule', 'Analysis', 'Confidence'] as const;
  const propositions: RawEngineProposition[] = Array.from({ length: 3 }, (_, index) => {
    const fragment = `  Invented fragment ${index} — “α”.\nSecond line 🧭.  `;
    const boundary = index === 1;
    const actor = index === 0 ? 'Invented participant' : null;
    const cited = index === 1 ? 'Invented quoted authority' : null;
    return {
      id: `invented-${index}`,
      qualified_id: `invented:source-a/statement-${index}`,
      case_id: 'invented-case-a',
      source_id: 'invented-source-a',
      authority,
      text: `Invented statement ${index}.\nNo legal conclusion is asserted.`,
      role: index === 0 ? 'PARTY_ARGUMENT' : index === 1 ? 'COURT_RULE' : 'FACT',
      speaker: index === 0 ? 'Invented participant' : 'Invented reporting tribunal',
      attributed_actor: actor,
      cited_authority: cited,
      source_role: 'Invented source role',
      secondary_dimensions: {
        is_rejected_argument: false,
        is_legal_conclusion: index === 1,
        extra_classification: { label: 'Invented nested metadata', flags: [true, null, false] },
      },
      metadata: {
        attributed_actor: actor,
        cited_authority: cited,
        evidentiary_source: null,
        is_boundary_case: boundary,
        dangerous_confusion_risk: index === 1 ? 'Invented attribution risk.' : null,
      },
      boundary,
      review_warnings: index === 1 ? ['Invented ownership check pending.'] : [],
      support_status: index === 1 ? 'blocked' : 'unreviewed',
      citations: [
        {
          page: index + 1,
          verbatim: fragment,
          char_start: 70,
          char_end: 70 + Array.from(fragment).length,
          supplied_marker: 'invented citation metadata',
        },
        ...(index === 0
          ? [{ page: 9, verbatim: 'Invented separate fragment.', char_start: 5, char_end: 32 }]
          : []),
      ],
      extra_proposition_metadata: { ordered: ['second', 'first'], untouched: null },
    };
  });
  const candidateIndexes = [[], [0], [0, 1], [2], [0, 2]];
  const nodes: RawEngineResult['decision_path']['nodes'] = ids.map((id, index) => {
    const aggregate = index === 4;
    const candidates = candidateIndexes[index].map((position) => ({
      ...structuredClone(propositions[position]),
      ...(index === 2
        ? { retrieval_score: 0, selection_basis: 'Invented candidate retrieval.' }
        : {}),
    }));
    return {
      id,
      title: `Invented condition ${index}`,
      question: `What invented input does condition ${index} need?`,
      answer: 'Unresolved',
      answer_value: 'unknown',
      reason: 'No invented matter evidence was supplied.',
      issue_type: aggregate ? 'disposition' : 'element',
      doctrine,
      doctrines: [doctrine],
      status: 'unresolved',
      consequence: `Invented consequence ${index}.`,
      rule_unit: aggregate ? '' : id,
      legal_tests: [],
      authorities: [authority],
      authority: [authority],
      depends_on: aggregate ? [...prerequisites] : [],
      required_facts: aggregate ? [] : [requests[index]],
      fact_triggers: aggregate ? [] : [requests[index]],
      requirement_spec: aggregate ? { all: prerequisites.map((atom) => ({ atom })) } : { atom: id },
      legal_rule: 'Invented rule field. Not a legal assertion.',
      legal_sources: candidates,
      legal_context: propositions.map((proposition, position) => ({
        ...structuredClone(proposition),
        retrieval_score: index + position / 10,
        selection_basis: `Invented context occurrence ${index}/${position}.`,
      })),
      legal_support: {
        status: 'unreviewed',
        proposition_ids: candidates.map((proposition) => proposition.qualified_id),
        reason: 'Invented interpretation has not been reviewed.',
      },
      evidence_assessment: {
        status: 'UNRESOLVED',
        supporting_ids: [],
        contrary_ids: [],
        assumed_ids: [],
        missing: aggregate ? [...prerequisites] : [id],
        reason: 'No evidence.',
        reviews: [],
      },
      known_facts: [],
      missing_facts: aggregate ? [...requests] : [requests[index]],
      disputed_facts: [],
      outcome_effects: [],
      yes_next: '',
      no_next: '',
      branches: {
        yes: { next: '', effect: '', label: '' },
        no: { next: '', effect: '', label: '' },
      },
      active_branches: [],
      eliminated_branches: [],
      reachable_next_nodes: [],
      source_index: index,
      extra_node_metadata: { original_position: index },
    };
  });
  const edges: RawEngineResult['decision_path']['edges'] = [
    ...prerequisites.map((source) => ({
      source,
      target: ids[4],
      relationship: 'depends_on' as const,
    })),
    ...prerequisites.slice(0, 3).map((source, index) => ({
      source,
      target: prerequisites[index + 1],
      relationship: 'sequence' as const,
    })),
  ].map((edge, index) => ({
    ...edge,
    label: `Invented edge ${index}`,
    branch: '',
    effect: '',
    is_active: index === 0 ? false : null,
    is_eliminated: null,
    extra_edge_metadata: { index },
  }));
  return {
    question: 'Invented fidelity question — preserve whitespace.\n  Second line.',
    decision_path: {
      path_type: 'invented-example',
      title: 'Invented review path',
      summary: 'Invented unresolved summary.',
      jurisdiction: 'Invented jurisdiction',
      active_doctrines: [doctrine],
      nodes,
      edges,
      critical_node: ids[0],
      final_standard: '',
      status: 'unresolved',
      missing_facts: [...requests],
      fact_triggers: [...requests],
      issue_count: 5,
      has_ordering_cycle: false,
      ordering_warnings: [],
      execution: {
        ordered_node_ids: [...ids],
        active_node_ids: [...prerequisites],
        blocked_node_ids: [ids[4]],
        resolved_node_ids: [],
        threshold_node_ids: [],
        outcome_node_ids: [ids[4]],
        critical_node_id: ids[0],
        retrieval_targets: {
          node_ids: [...prerequisites],
          doctrines: [doctrine],
          authorities: [authority],
          legal_tests: [...prerequisites],
          rule_units: [...prerequisites],
        },
        fact_targets: {
          required: [...requests],
          known: [],
          missing: [...requests],
          disputed: [],
          outcome_determinative: [...requests],
        },
        synthesis_targets: {
          active_node_ids: [...prerequisites],
          threshold_node_ids: [],
          outcome_node_ids: [ids[4]],
          required_sections: [...sectionNames],
          governing_standard: '',
        },
        validation_targets: {
          required_node_ids: [...ids],
          required_doctrines: [doctrine],
          required_authorities: [authority],
          required_legal_tests: [...prerequisites],
          required_outcomes: nodes.map((node) => node.consequence),
          required_sections: [...sectionNames],
        },
      },
    },
    sections: {
      'Short Answer': '  Invented unresolved answer.  ',
      Rule: 'Invented rule.',
      Analysis: 'Invented analysis.\n\nSecond paragraph.',
      Confidence: 'Unreviewed invented output.',
      'Extra section': 'Retain unknown section text.',
    },
    matter_evidence: [],
    case_cards: [
      {
        case: authority,
        name: authority,
        role: 'invented-foundation',
        group: doctrine,
        doctrine,
        source: 'invented-source-label.txt',
        retrieved: true,
        quote: 'Invented source summary.',
        context: '',
        excerpts: [],
        full_text: '',
        why_matters: 'Structural test only.',
        anchor: 'invented-anchor',
        case_score: 82.5,
      },
    ],
    doctrinal_thread: { doctrine, thread: [] },
    extra_root_metadata: { exact_text: 'α\n  β', nested: [null, true, 0] },
  };
}

/** Independent expectations derived from raw fields, not production projection helpers. */
function expectFidelity(raw: RawEngineResult, snapshot: EngineSnapshot) {
  expect(snapshot.raw).toEqual(raw);
  expect(snapshot.question).toBe(raw.question);
  expect(snapshot.sections).toEqual(raw.sections);
  expect(snapshot.execution).toEqual(raw.decision_path.execution);
  expect(snapshot.nodes.map((node) => node.id)).toEqual(
    raw.decision_path.nodes.map((node) => node.id),
  );
  expect(Object.keys(snapshot.nodesById)).toEqual(raw.decision_path.nodes.map((node) => node.id));

  const occurrences = raw.decision_path.nodes.flatMap((node) =>
    (['legal_sources', 'legal_context'] as const).flatMap((field) =>
      node[field].map((proposition, index) => ({ nodeId: node.id, field, index, proposition })),
    ),
  );
  expect(snapshot.mentions).toHaveLength(occurrences.length);
  expect(new Set(snapshot.mentions.map((mention) => mention.id)).size).toBe(occurrences.length);
  occurrences.forEach((occurrence, index) => {
    const actual = snapshot.mentions[index];
    expect(actual.nodeId).toBe(occurrence.nodeId);
    expect(actual.sourceField).toBe(occurrence.field);
    expect(actual.category).toBe(
      occurrence.field === 'legal_sources' ? 'candidate-legal-source' : 'retrieved-legal-context',
    );
    expect(actual.index).toBe(occurrence.index);
    expect(actual.propositionId).toBe(occurrence.proposition.qualified_id);
    expect(actual.raw).toEqual(occurrence.proposition);
    expect(actual.retrievalScore).toBe(occurrence.proposition.retrieval_score);
    expect(actual.selectionBasis).toBe(occurrence.proposition.selection_basis);
    expect(Object.hasOwn(actual, 'retrievalScore')).toBe(
      Object.hasOwn(occurrence.proposition, 'retrieval_score'),
    );
    expect(Object.hasOwn(actual, 'selectionBasis')).toBe(
      Object.hasOwn(occurrence.proposition, 'selection_basis'),
    );
  });

  const canonicalIds = [...new Set(occurrences.map(({ proposition }) => proposition.qualified_id))];
  expect(snapshot.propositions.map((proposition) => proposition.qualifiedId)).toEqual(canonicalIds);
  expect(Object.keys(snapshot.propositionsById)).toEqual(canonicalIds);
  for (const id of canonicalIds) {
    const related = occurrences.filter(({ proposition }) => proposition.qualified_id === id);
    const first = related[0].proposition;
    const actual = snapshot.propositionsById[id];
    const expectedCanonical = Object.fromEntries(
      Object.entries(first).filter(
        ([key]) => !['retrieval_score', 'selection_basis'].includes(key),
      ),
    );
    const actualCanonical = Object.fromEntries(
      Object.entries(actual).filter(
        ([key]) =>
          !['qualifiedId', 'shortId', 'mentionIds', 'nodeIds', 'citationSpans'].includes(key),
      ),
    );
    expect(actualCanonical).toEqual(expectedCanonical);
    expect(actual.shortId).toBe(first.id);
    expect(actual.nodeIds).toEqual([...new Set(related.map((occurrence) => occurrence.nodeId))]);
    expect(actual.mentionIds).toEqual(
      snapshot.mentions
        .filter((mention) => mention.propositionId === id)
        .map((mention) => mention.id),
    );
    expect(
      actual.citationSpans.map((span) =>
        Object.fromEntries(Object.entries(span).filter(([key]) => key !== 'id')),
      ),
    ).toEqual(first.citations);
    expect(new Set(actual.citationSpans.map((span) => span.id)).size).toBe(first.citations.length);
    expect(snapshot.propositions.find((proposition) => proposition.qualifiedId === id)).toEqual(
      actual,
    );
  }

  for (const node of raw.decision_path.nodes) {
    const actual = snapshot.nodesById[node.id];
    for (const [key, value] of Object.entries(node)) expect(actual[key]).toEqual(value);
    expect(actual.externalId).toBe(node.id);
    expect(actual.workflowStatus).toBe(
      raw.decision_path.execution.active_node_ids.includes(node.id) ? 'active' : 'blocked',
    );
    expect(actual.mentionIds).toEqual(
      snapshot.mentions
        .filter((mention) => mention.nodeId === node.id)
        .map((mention) => mention.id),
    );
    expect(actual.missingRecordIds).toEqual(
      snapshot.missingRecords
        .filter((record) => record.nodeIds.includes(node.id))
        .map((record) => record.id),
    );
    expect(snapshot.nodes.find((candidate) => candidate.id === node.id)).toEqual(actual);
  }
  expect(
    snapshot.edges.map((edge) =>
      Object.fromEntries(Object.entries(edge).filter(([key]) => key !== 'id')),
    ),
  ).toEqual(raw.decision_path.edges);
  expect(new Set(snapshot.edges.map((edge) => edge.id)).size).toBe(raw.decision_path.edges.length);
  const requests = [...new Set(raw.decision_path.missing_facts)];
  expect(snapshot.missingRecords.map((record) => record.text)).toEqual(requests);
  expect(new Set(snapshot.missingRecords.map((record) => record.id)).size).toBe(requests.length);
  for (const record of snapshot.missingRecords) {
    expect(record.requiredByNodeIds).toEqual(
      raw.decision_path.nodes
        .filter((node) => node.required_facts.includes(record.text))
        .map((node) => node.id),
    );
    expect(record.nodeIds).toEqual(
      raw.decision_path.nodes
        .filter(
          (node) =>
            node.required_facts.includes(record.text) || node.missing_facts.includes(record.text),
        )
        .map((node) => node.id),
    );
  }
}

type Mutable<T> = T extends object ? { -readonly [K in keyof T]: Mutable<T[K]> } : T;

describe('independent raw-to-snapshot fidelity', () => {
  it('preserves all raw fields and every canonical, mention, edge and missing-record projection', () => {
    const raw = fidelityFixture();
    const before = structuredClone(raw);
    const snapshot = parseEngineResult(raw);
    expectFidelity(raw, snapshot);
    expect(raw).toEqual(before);
    expect(snapshot.raw).not.toBe(raw);
    expect(Object.isFrozen(snapshot)).toBe(true);
  });

  const corruptions: [string, (snapshot: Mutable<EngineSnapshot>) => void][] = [
    [
      'canonical attribution',
      (snapshot) => {
        snapshot.propositions[0].speaker = 'Different invented actor';
      },
    ],
    [
      'nested canonical metadata',
      (snapshot) => {
        snapshot.propositions[0].secondary_dimensions.is_legal_conclusion = true;
      },
    ],
    [
      'exact fragment whitespace',
      (snapshot) => {
        snapshot.propositions[0].citationSpans[0].verbatim =
          snapshot.propositions[0].citationSpans[0].verbatim.trim();
      },
    ],
    [
      'mention category',
      (snapshot) => {
        snapshot.mentions[0].category = 'candidate-legal-source';
      },
    ],
    [
      'mention score',
      (snapshot) => {
        snapshot.mentions[0].retrievalScore = 999;
      },
    ],
    [
      'mention basis',
      (snapshot) => {
        snapshot.mentions[0].selectionBasis = 'Changed invented basis';
      },
    ],
    [
      'mention ordering',
      (snapshot) => {
        snapshot.mentions.reverse();
      },
    ],
    [
      'null edge flag',
      (snapshot) => {
        snapshot.edges[1].is_active = false;
      },
    ],
    [
      'downstream versus required record links',
      (snapshot) => {
        snapshot.missingRecords[0].requiredByNodeIds.push('fictional-result');
      },
    ],
    [
      'synthesis whitespace',
      (snapshot) => {
        snapshot.sections.Analysis = snapshot.sections.Analysis.trim().replaceAll('\n', ' ');
      },
    ],
  ];
  it.each(corruptions)('the comparator detects altered %s', (_description, corrupt) => {
    const raw = fidelityFixture();
    const corrupted = structuredClone(parseEngineResult(raw)) as Mutable<EngineSnapshot>;
    corrupt(corrupted);
    expect(() => expectFidelity(raw, corrupted)).toThrow();
  });
});

describe.skipIf(!process.env.AUCTIS_ENGINE_SAMPLE)(
  'authorized external fidelity input (never bundled)',
  () => {
    it('compares every supplied raw field and occurrence without saving source content', () => {
      const text = readFileSync(process.env.AUCTIS_ENGINE_SAMPLE!, 'utf8');
      expectFidelity(JSON.parse(text) as RawEngineResult, parseEngineText(text));
    });
  },
);

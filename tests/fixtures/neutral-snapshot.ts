import type { RawEngineProposition, RawEngineResult } from '../../src/engine';

/** Entirely invented structural data. No supplied source passages or proprietary JSON. */
export function neutralSnapshotFixture(): RawEngineResult {
  const ids = ['scope-check', 'approval-check', 'notice-check', 'choice-check', 'result-check'];
  const requests = ['Request terms.', 'Request votes.', 'Request notices.', 'Request choices.'];
  const propositions: RawEngineProposition[] = Array.from({ length: 28 }, (_, index) => {
    const blocked = [12, 25, 27].includes(index);
    const passage = `Invented fragment ${index}.\nNot a judicial quotation.`;
    const attribution = index === 0 ? 'Fictional lower tribunal' : null;
    const citations = [
      { page: index + 1, verbatim: passage, char_start: 100, char_end: 100 + passage.length },
    ];
    if ([18, 27].includes(index)) {
      citations.push({
        page: index + 2,
        verbatim: 'Next fragment.',
        char_start: 200,
        char_end: 214,
      });
    }
    return {
      id: `p${index}`,
      qualified_id: `fictional-source-a:p${index}`,
      case_id: 'fictional-case-a',
      source_id: 'fictional-source-a',
      authority: 'Invented case label',
      text: `Invented proposition ${index}.`,
      role: index === 25 ? 'PARTY_ARGUMENT' : index === 8 ? 'FACT' : 'COURT_RULE',
      speaker: index === 25 ? 'Fictional claimants' : 'Fictional reporting tribunal',
      attributed_actor: attribution,
      cited_authority: null,
      source_role: 'Invented source classification',
      secondary_dimensions: { is_rejected_argument: index === 25, is_legal_conclusion: false },
      metadata: {
        attributed_actor: attribution,
        cited_authority: null,
        evidentiary_source: null,
        is_boundary_case: false,
        dangerous_confusion_risk: null,
      },
      boundary: false,
      review_warnings: blocked ? ['Invented ownership or rejection warning.'] : [],
      support_status: blocked ? 'blocked' : 'unreviewed',
      citations,
    };
  });
  const candidateIndexes = [[0, 1, 2], [2, 3], [4, 5], [6], [0, 1, 2, 4, 6]];
  const contextIndexes = [
    [0, 7, 8, 9, 10, 11, 12],
    [2, 13, 14, 15, 16, 17, 18],
    [4, 19, 20, 21, 22, 23, 24],
    [6, 25, 26, 27, 7, 8, 9],
    [10, 11, 12, 13, 14, 15, 16],
  ];
  const nodes: RawEngineResult['decision_path']['nodes'] = ids.map((id, index) => {
    const aggregate = index === 4;
    return {
      id,
      title: `Invented condition ${index}`,
      question: `What is needed for invented condition ${index}?`,
      answer: 'Unresolved',
      answer_value: 'unknown',
      reason: 'No invented matter evidence supplied.',
      issue_type: aggregate ? 'disposition' : 'element',
      doctrine: 'fictional-doctrine',
      doctrines: ['fictional-doctrine'],
      status: 'unresolved',
      consequence: `Invented consequence ${index}.`,
      rule_unit: aggregate ? '' : id,
      legal_tests: [],
      authorities: ['Invented case label'],
      authority: ['Invented case label'],
      depends_on: aggregate ? ids.slice(0, 4) : [],
      required_facts: aggregate ? [] : [requests[index]],
      fact_triggers: aggregate ? [] : [requests[index]],
      requirement_spec: aggregate
        ? { all: ids.slice(0, 4).map((atom) => ({ atom })) }
        : { atom: id },
      legal_rule: 'Invented rule text; no legal rule claimed.',
      legal_sources: candidateIndexes[index].map((i) => structuredClone(propositions[i])),
      legal_context: contextIndexes[index].map((i, position) => ({
        ...structuredClone(propositions[i]),
        retrieval_score: (index + position) / 100,
        selection_basis: `Invented lexical retrieval at node ${index}.`,
      })),
      legal_support: {
        status: 'unreviewed',
        proposition_ids: candidateIndexes[index].map((i) => propositions[i].qualified_id),
        reason: 'Interpretation remains unreviewed.',
      },
      evidence_assessment: {
        status: 'UNRESOLVED',
        supporting_ids: [],
        contrary_ids: [],
        assumed_ids: [],
        missing: aggregate ? ids.slice(0, 4) : [id],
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
    };
  });
  const edges: RawEngineResult['decision_path']['edges'] = [
    ...ids
      .slice(0, 4)
      .map((source) => ({ source, target: ids[4], relationship: 'depends_on' as const })),
    ...ids.slice(0, 3).map((source, index) => ({
      source,
      target: ids[index + 1],
      relationship: 'sequence' as const,
    })),
  ].map((edge) => ({
    ...edge,
    label: 'Invented relation',
    branch: '',
    effect: '',
    is_active: null,
    is_eliminated: null,
  }));
  return {
    question: 'Invented research question for structural testing only.',
    decision_path: {
      path_type: 'example',
      title: 'Invented pathway',
      summary: 'Unresolved demonstration.',
      jurisdiction: 'Invented jurisdiction',
      active_doctrines: ['fictional-doctrine'],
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
        active_node_ids: ids.slice(0, 4),
        blocked_node_ids: [ids[4]],
        resolved_node_ids: [],
        threshold_node_ids: [],
        outcome_node_ids: [ids[4]],
        critical_node_id: ids[0],
        retrieval_targets: {
          node_ids: ids.slice(0, 4),
          doctrines: ['fictional-doctrine'],
          authorities: ['Invented case label'],
          legal_tests: ids.slice(0, 4),
          rule_units: ids.slice(0, 4),
        },
        fact_targets: {
          required: [...requests],
          known: [],
          missing: [...requests],
          disputed: [],
          outcome_determinative: [...requests],
        },
        synthesis_targets: {
          active_node_ids: ids.slice(0, 4),
          threshold_node_ids: [],
          outcome_node_ids: [ids[4]],
          required_sections: ['Short Answer', 'Rule', 'Analysis', 'Confidence'],
          governing_standard: '',
        },
        validation_targets: {
          required_node_ids: [...ids],
          required_doctrines: ['fictional-doctrine'],
          required_authorities: ['Invented case label'],
          required_legal_tests: ids.slice(0, 4),
          required_outcomes: nodes.map((node) => node.consequence),
          required_sections: ['Short Answer', 'Rule', 'Analysis', 'Confidence'],
        },
      },
    },
    sections: {
      'Short Answer': 'Unresolved fictional answer.',
      Rule: 'Invented rule text.',
      Analysis: 'Invented analysis.',
      Confidence: 'Low; no matter evidence.',
    },
    matter_evidence: [],
    case_cards: [
      {
        case: 'Invented case label',
        name: 'Invented case label',
        role: 'foundation',
        group: 'fictional-doctrine',
        doctrine: 'fictional-doctrine',
        source: 'invented-unavailable.txt',
        retrieved: true,
        quote: 'Invented case summary, not an authenticated quotation.',
        context: '',
        excerpts: [],
        full_text: '',
        why_matters: 'Structural test.',
        anchor: 'example',
        case_score: 82,
      },
    ],
    doctrinal_thread: {
      doctrine: 'fictional-doctrine',
      thread: [
        {
          case: 'Invented later case',
          role: 'background',
          point: 'No linked source text.',
          doctrine: 'fictional-doctrine',
        },
      ],
    },
  };
}

import { EngineImportError } from './json';
import type { RawEngineProposition, RawEngineResult } from './schema';

const reject = (message: string): never => {
  throw new EngineImportError('integrity', message);
};
const unique = (values: readonly string[]) => new Set(values).size === values.length;
const sameSet = (left: readonly string[], right: readonly string[]) =>
  unique(left) &&
  unique(right) &&
  left.length === right.length &&
  left.every((x) => right.includes(x));

/** Stable across object-key ordering, while preserving array order and every nested field. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Only these two fields belong to an occurrence rather than the canonical proposition. */
export function canonicalProposition(proposition: RawEngineProposition): RawEngineProposition {
  const canonical = { ...proposition };
  delete canonical.retrieval_score;
  delete canonical.selection_basis;
  return canonical;
}

export function validateEngineIntegrity(data: RawEngineResult): void {
  const path = data.decision_path;
  const nodes = path.nodes;
  const nodeIds = nodes.map((node) => node.id);
  if (!unique(nodeIds)) reject('The snapshot contains duplicate node identifiers.');
  const elements = nodes.filter((node) => node.issue_type === 'element');
  const dispositions = nodes.filter((node) => node.issue_type === 'disposition');
  if (elements.length !== 4 || dispositions.length !== 1) {
    reject('This import requires four prerequisite nodes and one disposition.');
  }
  const elementIds = elements.map((node) => node.id);
  const disposition = dispositions[0];
  const requireNodes = (values: readonly string[]) => {
    if (!unique(values) || values.some((value) => !nodeIds.includes(value))) {
      reject('A node reference is missing or repeated.');
    }
  };
  const requireSet = (actual: readonly string[], expected: readonly string[], message: string) => {
    if (!sameSet(actual, expected)) reject(message);
  };
  if (!unique(nodes.map((node) => String(node.source_index)))) {
    reject('Node source positions must be distinct.');
  }
  requireNodes([path.critical_node]);
  if (!elementIds.includes(path.critical_node)) {
    reject('The investigation priority must name an active prerequisite.');
  }
  const propositionSignatures = new Map<string, string>();
  const sourceCases = new Map<string, string>();
  const sourceShortIds = new Map<string, string>();
  const sourceSpans = new Map<string, string>();
  for (const node of nodes) {
    requireNodes(node.depends_on);
    requireNodes(node.evidence_assessment.missing);
    requireNodes(node.reachable_next_nodes);
    for (const next of [
      node.yes_next,
      node.no_next,
      node.branches.yes.next,
      node.branches.no.next,
    ]) {
      if (next) requireNodes([next]);
    }
    // The supported snapshot has no resolved branches or matter evidence.
    if (
      node.yes_next ||
      node.no_next ||
      node.branches.yes.next ||
      node.branches.no.next ||
      node.reachable_next_nodes.length
    ) {
      reject('Evaluated next branches are outside this no-evidence import contract.');
    }
    if (node.issue_type === 'element') {
      if (
        !('atom' in node.requirement_spec) ||
        node.requirement_spec.atom !== node.id ||
        node.depends_on.length !== 0
      ) {
        reject('Each prerequisite must retain its own atomic requirement.');
      }
      requireSet(
        node.evidence_assessment.missing,
        [node.id],
        'A prerequisite must retain its unresolved factual requirement.',
      );
    } else {
      if (!('all' in node.requirement_spec)) {
        reject('The disposition must contain the four-atom all requirement.');
      }
      const atoms = (node.requirement_spec as { all: { atom: string }[] }).all;
      requireSet(
        atoms.map((entry) => entry.atom),
        elementIds,
        'Disposition atoms are inconsistent.',
      );
      requireSet(node.depends_on, elementIds, 'Disposition dependencies are inconsistent.');
      requireSet(
        node.evidence_assessment.missing,
        elementIds,
        'Disposition missing requirements are inconsistent.',
      );
    }
    for (const category of ['legal_sources', 'legal_context'] as const) {
      for (const proposition of node[category]) {
        const key = proposition.qualified_id;
        const signature = canonicalJson(canonicalProposition(proposition));
        if (propositionSignatures.has(key) && propositionSignatures.get(key) !== signature) {
          reject('Repeated qualified propositions contain conflicting canonical fields.');
        }
        propositionSignatures.set(key, signature);
        const pair = JSON.stringify([proposition.source_id, proposition.id]);
        if (sourceShortIds.has(pair) && sourceShortIds.get(pair) !== key) {
          reject('A source and short identifier name conflicting qualified propositions.');
        }
        sourceShortIds.set(pair, key);
        if (
          sourceCases.has(proposition.source_id) &&
          sourceCases.get(proposition.source_id) !== proposition.case_id
        ) {
          reject('A source identifier is assigned to conflicting case identities.');
        }
        sourceCases.set(proposition.source_id, proposition.case_id);
        for (const citation of proposition.citations) {
          const spanKey = JSON.stringify([
            proposition.source_id,
            citation.page,
            citation.char_start,
            citation.char_end,
          ]);
          if (sourceSpans.has(spanKey) && sourceSpans.get(spanKey) !== citation.verbatim) {
            reject('The same source location contains conflicting supplied excerpt text.');
          }
          sourceSpans.set(spanKey, citation.verbatim);
        }
      }
    }
    requireSet(
      node.legal_support.proposition_ids,
      [...new Set(node.legal_sources.map((item) => item.qualified_id))],
      'Claimed legal support must reference this node’s candidate source propositions.',
    );
  }
  const dependencies = path.edges.filter((edge) => edge.relationship === 'depends_on');
  const sequences = path.edges.filter((edge) => edge.relationship === 'sequence');
  if (dependencies.length !== 4 || sequences.length !== 3) {
    reject('This snapshot requires four dependency edges and three ordering edges.');
  }
  for (const edge of path.edges) {
    requireNodes([edge.source, edge.target]);
    if (edge.is_active === true && edge.is_eliminated === true) {
      reject('An edge cannot be both active and eliminated.');
    }
  }
  requireSet(
    dependencies.map((edge) => edge.source),
    elementIds,
    'Each prerequisite must feed the disposition through a dependency edge.',
  );
  if (dependencies.some((edge) => edge.target !== disposition.id)) {
    reject('Dependency targets must match the disposition’s requirements.');
  }
  const execution = path.execution;
  requireSet(execution.ordered_node_ids, nodeIds, 'Execution ordering must name all nodes once.');
  requireSet(execution.active_node_ids, elementIds, 'All four prerequisites must remain active.');
  requireSet(execution.blocked_node_ids, [disposition.id], 'The disposition must remain blocked.');
  requireSet(
    execution.outcome_node_ids,
    [disposition.id],
    'The outcome reference is inconsistent.',
  );
  if (execution.critical_node_id !== path.critical_node) {
    reject('Investigation-priority references conflict.');
  }
  for (const edge of path.edges) {
    if (
      execution.ordered_node_ids.indexOf(edge.source) >=
      execution.ordered_node_ids.indexOf(edge.target)
    ) {
      reject('Edges conflict with the supplied acyclic execution ordering.');
    }
  }
  const orderedElements = execution.ordered_node_ids.filter((value) => elementIds.includes(value));
  const expectedSequences = orderedElements
    .slice(0, -1)
    .map((source, index) => JSON.stringify([source, orderedElements[index + 1]]));
  requireSet(
    sequences.map((edge) => JSON.stringify([edge.source, edge.target])),
    expectedSequences,
    'Sequence edges must preserve the supplied prerequisite reading order.',
  );
  const retrieval = execution.retrieval_targets;
  const synthesis = execution.synthesis_targets;
  const validation = execution.validation_targets;
  for (const list of [
    retrieval.node_ids,
    retrieval.legal_tests,
    retrieval.rule_units,
    synthesis.active_node_ids,
    validation.required_legal_tests,
  ]) {
    requireSet(list, elementIds, 'An execution target list conflicts with the prerequisite set.');
  }
  requireSet(synthesis.outcome_node_ids, [disposition.id], 'Synthesis outcome is inconsistent.');
  requireSet(validation.required_node_ids, nodeIds, 'Validation node targets are inconsistent.');
  for (const list of [synthesis.required_sections, validation.required_sections]) {
    requireSet(
      list,
      ['Short Answer', 'Rule', 'Analysis', 'Confidence'],
      'Required sections conflict.',
    );
  }
  for (const list of [retrieval.doctrines, validation.required_doctrines]) {
    requireSet(list, path.active_doctrines, 'Execution doctrine targets conflict with the path.');
  }
  const authorities = [...new Set(nodes.flatMap((node) => node.authorities))];
  for (const list of [retrieval.authorities, validation.required_authorities]) {
    requireSet(list, authorities, 'Execution authority targets conflict with the nodes.');
  }
  requireSet(
    validation.required_outcomes,
    nodes.map((node) => node.consequence),
    'Execution outcome text conflicts with the nodes.',
  );
  const requests = [...new Set(elements.flatMap((node) => node.required_facts))];
  if (requests.length !== 4 || elements.some((node) => node.required_facts.length !== 1)) {
    reject('This no-evidence snapshot requires four distinct prerequisite record requests.');
  }
  const factTargets = execution.fact_targets;
  for (const list of [
    path.missing_facts,
    path.fact_triggers,
    factTargets.required,
    factTargets.missing,
    factTargets.outcome_determinative,
    disposition.missing_facts,
  ]) {
    requireSet(list, requests, 'Missing-record request categories are inconsistent.');
  }
  for (const node of elements) {
    requireSet(node.missing_facts, node.required_facts, 'Node record requests conflict.');
    requireSet(node.fact_triggers, node.required_facts, 'Node fact triggers conflict.');
  }
  if (disposition.required_facts.length || disposition.fact_triggers.length) {
    reject('The disposition must retain its references to the four prerequisite requests.');
  }
}

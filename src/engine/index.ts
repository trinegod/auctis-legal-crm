import { canonicalProposition, validateEngineIntegrity } from './integrity';
import { assertBoundedJson, EngineImportError, parseUniqueJson } from './json';
import { PythonCorwinResultSchema } from './schema';
import type {
  RawEngineCitation,
  RawEngineEdge,
  RawEngineNode,
  RawEngineProposition,
  RawEngineResult,
} from './schema';

export { EngineImportError } from './json';
export { MAX_ENGINE_BYTES } from './schema';
export type { EngineImportErrorCode } from './json';
export type {
  RawEngineResult,
  RawEngineNode,
  RawEngineProposition,
  RawEngineCitation,
  RawEngineEdge,
} from './schema';

export type DeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;
export type MentionCategory = 'candidate-legal-source' | 'retrieved-legal-context';
export interface EngineMention {
  readonly id: string;
  readonly nodeId: string;
  readonly propositionId: string;
  readonly category: MentionCategory;
  readonly sourceField: 'legal_sources' | 'legal_context';
  readonly index: number;
  readonly retrievalScore?: number;
  readonly selectionBasis?: string;
  readonly raw: DeepReadonly<RawEngineProposition>;
}
export interface EngineMissingRecord {
  readonly id: string;
  readonly text: string;
  readonly nodeIds: readonly string[];
  readonly requiredByNodeIds: readonly string[];
}
export type EngineCitation = DeepReadonly<RawEngineCitation> & { readonly id: string };
export type EngineProposition = DeepReadonly<RawEngineProposition> & {
  readonly qualifiedId: string;
  readonly shortId: string;
  readonly mentionIds: readonly string[];
  readonly nodeIds: readonly string[];
  readonly citationSpans: readonly EngineCitation[];
};
export type EngineNode = DeepReadonly<RawEngineNode> & {
  readonly externalId: string;
  readonly workflowStatus: 'active' | 'blocked' | 'resolved' | 'unknown';
  readonly mentionIds: readonly string[];
  readonly missingRecordIds: readonly string[];
};
export type EngineEdge = DeepReadonly<RawEngineEdge> & { readonly id: string };
export interface EngineSnapshot {
  readonly sourceMode: 'engine-snapshot';
  readonly raw: DeepReadonly<RawEngineResult>;
  readonly question: string;
  readonly nodes: readonly EngineNode[];
  readonly nodesById: Readonly<Record<string, EngineNode>>;
  readonly propositions: readonly EngineProposition[];
  readonly propositionsById: Readonly<Record<string, EngineProposition>>;
  readonly mentions: readonly EngineMention[];
  readonly edges: readonly EngineEdge[];
  readonly missingRecords: readonly EngineMissingRecord[];
  readonly sections: Readonly<Record<string, string>>;
  readonly execution: DeepReadonly<RawEngineResult['decision_path']['execution']>;
  readonly warnings: readonly string[];
}

// Identity is held outside the supplied data. It certifies parser passage, never legal validity.
const validatedSnapshots = new WeakSet<object>();
export function isValidatedEngineSnapshot(value: unknown): value is EngineSnapshot {
  return !!value && typeof value === 'object' && validatedSnapshots.has(value);
}

function freeze<T>(value: T): DeepReadonly<T> {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value as DeepReadonly<T>;
}

/** Length-prefix-free composite identity: JSON tuples are unambiguous and reversible. */
function key(kind: string, ...parts: (string | number)[]): string {
  return JSON.stringify([kind, ...parts]);
}

function lookup<T>(entries: readonly (readonly [string, T])[]): Record<string, T> {
  const result = Object.create(null) as Record<string, T>;
  for (const [id, value] of entries) result[id] = value;
  return result;
}

/** No transport, storage, legal inference, file ownership, or synthetic fallback occurs here. */
export function parseEngineResult(input: unknown): EngineSnapshot {
  assertBoundedJson(input);
  const result = PythonCorwinResultSchema.safeParse(input);
  if (!result.success) {
    throw new EngineImportError(
      'schema',
      'The file does not match the supported unresolved, no-evidence Corwin snapshot structure. Check required fields, review states, and citation offsets.',
    );
  }
  validateEngineIntegrity(result.data);
  // Passthrough metadata may reference the caller's object. Clone before freezing, so parsing
  // neither mutates/freezes input nor retains a mutable alias to unrecognized nested metadata.
  const data = JSON.parse(JSON.stringify(result.data)) as RawEngineResult;
  const raw = freeze(data);
  const mentions: EngineMention[] = [];
  const canonicals = new Map<string, RawEngineProposition>();
  for (const node of data.decision_path.nodes) {
    for (const field of ['legal_sources', 'legal_context'] as const) {
      node[field].forEach((proposition, index) => {
        canonicals.set(proposition.qualified_id, canonicalProposition(proposition));
        mentions.push({
          id: key('mention', node.id, field, proposition.qualified_id, index),
          nodeId: node.id,
          propositionId: proposition.qualified_id,
          category:
            field === 'legal_sources' ? 'candidate-legal-source' : 'retrieved-legal-context',
          sourceField: field,
          index,
          ...(proposition.retrieval_score !== undefined
            ? { retrievalScore: proposition.retrieval_score }
            : {}),
          ...(proposition.selection_basis !== undefined
            ? { selectionBasis: proposition.selection_basis }
            : {}),
          raw: proposition,
        });
      });
    }
  }
  const propositions: EngineProposition[] = [...canonicals].map(([qualifiedId, proposition]) => {
    const related = mentions.filter((mention) => mention.propositionId === qualifiedId);
    return {
      ...proposition,
      qualifiedId,
      shortId: proposition.id,
      mentionIds: related.map((mention) => mention.id),
      nodeIds: [...new Set(related.map((mention) => mention.nodeId))],
      citationSpans: proposition.citations.map((span, index) => ({
        ...span,
        id: key('citation', qualifiedId, index, span.page, span.char_start, span.char_end),
      })),
    };
  });
  const requests = [...new Set(data.decision_path.missing_facts)];
  const missingRecords: EngineMissingRecord[] = requests.map((text, index) => ({
    id: key('missing-record', index, text),
    text,
    nodeIds: data.decision_path.nodes
      .filter((node) => node.missing_facts.includes(text) || node.required_facts.includes(text))
      .map((node) => node.id),
    requiredByNodeIds: data.decision_path.nodes
      .filter((node) => node.required_facts.includes(text))
      .map((node) => node.id),
  }));
  const execution = data.decision_path.execution;
  const nodes: EngineNode[] = data.decision_path.nodes.map((node) => ({
    ...node,
    externalId: node.id,
    workflowStatus: execution.active_node_ids.includes(node.id)
      ? 'active'
      : execution.blocked_node_ids.includes(node.id)
        ? 'blocked'
        : 'unknown',
    mentionIds: mentions
      .filter((mention) => mention.nodeId === node.id)
      .map((mention) => mention.id),
    missingRecordIds: missingRecords
      .filter((record) => record.nodeIds.includes(node.id))
      .map((r) => r.id),
  }));
  const snapshot = freeze({
    sourceMode: 'engine-snapshot' as const,
    raw,
    question: data.question,
    nodes,
    nodesById: lookup(nodes.map((node) => [node.id, node] as const)),
    propositions,
    propositionsById: lookup(propositions.map((prop) => [prop.qualifiedId, prop] as const)),
    mentions,
    edges: data.decision_path.edges.map((edge, index) => ({
      ...edge,
      id: key('edge', edge.source, edge.target, edge.relationship, index),
    })),
    missingRecords,
    sections: data.sections,
    execution,
    warnings: [
      'Frontend validation is based on one sample; no official backend schema version was supplied.',
      'Unrecognized metadata, if present, is retained without interpretation.',
      'Citation lengths are internally consistent; original source text and offset conventions are not authenticated.',
    ],
  });
  validatedSnapshots.add(snapshot);
  return snapshot;
}

export function parseEngineText(text: string): EngineSnapshot {
  return parseEngineResult(parseUniqueJson(text));
}

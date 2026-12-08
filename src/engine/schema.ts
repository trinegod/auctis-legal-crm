import { z } from 'zod';

/** Frontend-only contract for the supplied no-evidence snapshot, not a Python API schema. */
export const MAX_ENGINE_BYTES = 2 * 1024 * 1024;
export const MAX_ENGINE_DEPTH = 32;

const text = z.string().max(250_000);
const label = z.string().min(1).max(4_000);
// External identifiers are opaque. Do not normalize punctuation or case.
const id = z
  .string()
  .min(1)
  .max(512)
  .refine(
    (value) =>
      value.trim() === value &&
      !Array.from(value).some(
        (character) => character.charCodeAt(0) <= 32 || character.charCodeAt(0) === 127,
      ),
    {
      message: 'Expected a nonempty external identifier without whitespace or controls.',
    },
  );
const ids = z.array(id).max(1_000);
const texts = z.array(text).max(1_000);
const empty = z.array(z.never()).length(0);
const optionalAttribution = text.nullable().optional();
const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape).passthrough();

export const EngineCitationSchema = object({
  page: z.number().int().positive().max(1_000_000),
  verbatim: label.max(100_000),
  char_start: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  char_end: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
}).superRefine((span, ctx) => {
  if (span.char_end - span.char_start !== Array.from(span.verbatim).length) {
    ctx.addIssue({
      code: 'custom',
      message: 'Citation offsets must match the supplied Unicode code-point length.',
    });
  }
});

export const EnginePropositionSchema = object({
  id,
  qualified_id: id,
  case_id: id,
  source_id: id,
  authority: label,
  text: label.max(100_000),
  role: z.enum(['COURT_ANALYSIS', 'COURT_RULE', 'PROCEDURE', 'FACT', 'PARTY_ARGUMENT']),
  speaker: label.nullable(),
  attributed_actor: optionalAttribution,
  cited_authority: optionalAttribution,
  source_role: optionalAttribution,
  secondary_dimensions: object({
    is_rejected_argument: z.boolean(),
    is_legal_conclusion: z.boolean(),
  }),
  metadata: object({
    attributed_actor: optionalAttribution,
    cited_authority: optionalAttribution,
    evidentiary_source: optionalAttribution,
    is_boundary_case: z.boolean().optional(),
    dangerous_confusion_risk: optionalAttribution,
  }).optional(),
  boundary: z.boolean(),
  review_warnings: texts,
  support_status: z.enum(['unreviewed', 'blocked']),
  citations: z.array(EngineCitationSchema).min(1).max(100),
  retrieval_score: z.number().finite().optional(),
  selection_basis: label.optional(),
}).superRefine((proposition, ctx) => {
  const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
  if (
    proposition.secondary_dimensions.is_rejected_argument &&
    proposition.support_status !== 'blocked'
  ) {
    issue('Rejected arguments must retain blocked support status.');
  }
  if (proposition.support_status === 'blocked' && proposition.review_warnings.length === 0) {
    issue('Blocked support requires an explicit review warning.');
  }
  if (proposition.metadata) {
    for (const key of ['attributed_actor', 'cited_authority'] as const) {
      if (
        key in proposition.metadata &&
        key in proposition &&
        proposition.metadata[key] !== proposition[key]
      ) {
        issue('Repeated attribution metadata must be consistent.');
      }
    }
    if (
      proposition.metadata.is_boundary_case !== undefined &&
      proposition.metadata.is_boundary_case !== proposition.boundary
    ) {
      issue('Repeated boundary metadata must be consistent.');
    }
  }
});

// Requirement operators are integrity-critical; unknown logic cannot be treated as metadata.
const atom = z.object({ atom: id }).strict();
const requirement = z.union([atom, z.object({ all: z.array(atom).length(4) }).strict()]);
const branch = object({ next: text.max(512), effect: text, label: text });

export const EngineNodeSchema = object({
  id,
  title: label,
  question: label,
  answer: z.literal('Unresolved'),
  answer_value: z.literal('unknown'),
  reason: label,
  issue_type: z.enum(['element', 'disposition']),
  doctrine: label,
  doctrines: z.array(label).min(1).max(100),
  status: z.literal('unresolved'),
  consequence: text,
  rule_unit: text.max(512),
  legal_tests: empty,
  authorities: texts,
  authority: texts,
  depends_on: ids,
  required_facts: texts,
  fact_triggers: texts,
  requirement_spec: requirement,
  legal_rule: text,
  legal_sources: z.array(EnginePropositionSchema).max(1_000),
  legal_context: z.array(EnginePropositionSchema).max(1_000),
  legal_support: object({
    status: z.literal('unreviewed'),
    proposition_ids: ids,
    reason: label,
  }),
  evidence_assessment: object({
    status: z.literal('UNRESOLVED'),
    supporting_ids: empty,
    contrary_ids: empty,
    assumed_ids: empty,
    missing: ids,
    reason: label,
    reviews: empty,
  }),
  known_facts: empty,
  missing_facts: texts,
  disputed_facts: empty,
  outcome_effects: empty,
  yes_next: text.max(512),
  no_next: text.max(512),
  branches: object({ yes: branch, no: branch }),
  active_branches: empty,
  eliminated_branches: empty,
  reachable_next_nodes: ids,
  source_index: z.number().int().min(0).max(4),
});

export const EngineEdgeSchema = object({
  source: id,
  target: id,
  label: text,
  relationship: z.enum(['depends_on', 'sequence']),
  branch: text,
  effect: text,
  is_active: z.boolean().nullable(),
  is_eliminated: z.boolean().nullable(),
});

const sectionNames = z.enum(['Short Answer', 'Rule', 'Analysis', 'Confidence']);
const requiredSections = z.array(sectionNames).length(4);
export const EngineExecutionSchema = object({
  ordered_node_ids: ids,
  active_node_ids: ids,
  blocked_node_ids: ids,
  resolved_node_ids: empty,
  threshold_node_ids: empty,
  outcome_node_ids: ids,
  critical_node_id: id,
  retrieval_targets: object({
    node_ids: ids,
    doctrines: texts,
    authorities: texts,
    legal_tests: ids,
    rule_units: ids,
  }),
  fact_targets: object({
    required: texts,
    known: empty,
    missing: texts,
    disputed: empty,
    outcome_determinative: texts,
  }),
  synthesis_targets: object({
    active_node_ids: ids,
    threshold_node_ids: empty,
    outcome_node_ids: ids,
    required_sections: requiredSections,
    governing_standard: z.literal(''),
  }),
  validation_targets: object({
    required_node_ids: ids,
    required_doctrines: texts,
    required_authorities: texts,
    required_legal_tests: ids,
    required_outcomes: texts,
    required_sections: requiredSections,
  }),
});

export const PythonCorwinResultSchema = object({
  question: label,
  decision_path: object({
    path_type: label,
    title: label,
    summary: label,
    jurisdiction: label,
    active_doctrines: z.array(label).min(1).max(100),
    nodes: z.array(EngineNodeSchema).length(5),
    edges: z.array(EngineEdgeSchema).length(7),
    critical_node: id,
    final_standard: z.literal(''),
    status: z.literal('unresolved'),
    missing_facts: texts,
    fact_triggers: texts,
    issue_count: z.literal(5),
    has_ordering_cycle: z.literal(false),
    ordering_warnings: texts,
    execution: EngineExecutionSchema,
  }),
  sections: object({
    'Short Answer': text,
    Rule: text,
    Analysis: text,
    Confidence: label,
  }).catchall(text),
  matter_evidence: empty,
  case_cards: z
    .array(
      object({
        case: label,
        name: label,
        role: label,
        group: label,
        doctrine: label,
        source: label,
        retrieved: z.boolean(),
        quote: text,
        context: text,
        excerpts: empty,
        full_text: z.literal(''),
        why_matters: text,
        anchor: label,
        case_score: z.number().finite(),
      }),
    )
    .min(1)
    .max(100),
  doctrinal_thread: object({
    doctrine: label,
    thread: z.array(object({ case: label, role: label, point: text, doctrine: label })).max(100),
  }),
});

export type RawEngineResult = z.infer<typeof PythonCorwinResultSchema>;
export type RawEngineNode = z.infer<typeof EngineNodeSchema>;
export type RawEngineProposition = z.infer<typeof EnginePropositionSchema>;
export type RawEngineCitation = z.infer<typeof EngineCitationSchema>;
export type RawEngineEdge = z.infer<typeof EngineEdgeSchema>;

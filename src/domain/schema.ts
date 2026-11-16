import { z } from 'zod';

export const ProvenanceSchema = z.enum([
  'synthetic-demo',
  'illustrative-unverified',
  'verified-primary',
  'verified-secondary',
  'user-provided-unverified',
  'missing',
]);
export type Provenance = z.infer<typeof ProvenanceSchema>;
export const ToneSchema = z.enum(['neutral', 'blue', 'amber', 'coral', 'green']);
export type Tone = z.infer<typeof ToneSchema>;
export const DisplayStateSchema = z
  .object({
    label: z.string().min(1),
    tone: ToneSchema,
    explanation: z.string().min(1),
  })
  .strict();
export type DisplayState = z.infer<typeof DisplayStateSchema>;

const Id = z.string().regex(/^[a-z][a-z0-9_]*$/);
const Ids = z.array(Id);
const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Timestamp = z.string().datetime();
const base = {
  id: Id,
  title: z.string().min(1),
  summary: z.string().min(1),
  explanation: z.string().min(1),
  relatedIds: Ids,
  sourceIds: Ids,
  provenance: ProvenanceSchema,
  supportingIds: Ids,
  underminingIds: Ids,
  evidenceIds: Ids,
  questionIds: Ids,
};

export const DoctrineReviewStatusSchema = z.enum([
  'unreviewed',
  'requires-update',
  'practitioner-reviewed',
]);
export const MatterSchema = z
  .object({
    ...base,
    kind: z.literal('matter'),
    fictional: z.literal(true),
    jurisdiction: z.string(),
    fictionalTransactionDate: DateOnly,
    governingLawAsOf: DateOnly,
    doctrineReviewStatus: DoctrineReviewStatusSchema,
    updatedAt: Timestamp,
  })
  .strict();
export type Matter = z.infer<typeof MatterSchema>;
export const QuestionSchema = z
  .object({
    ...base,
    kind: z.enum(['question', 'open-question']),
    matterId: Id,
    questionText: z.string().min(1),
    assessmentId: Id,
  })
  .strict();
export type Question = z.infer<typeof QuestionSchema>;
export const LegalIssueSchema = z
  .object({
    ...base,
    kind: z.literal('issue'),
    description: z.string().min(1),
    applicability: z.enum(['unresolved', 'assumed-relevant', 'not-explored']),
    doctrineReviewStatus: DoctrineReviewStatusSchema,
  })
  .strict();
export type LegalIssue = z.infer<typeof LegalIssueSchema>;
export const ConditionSchema = z
  .object({
    ...base,
    kind: z.literal('condition'),
    issueId: Id,
    state: z.enum(['unresolved', 'assumed', 'concern', 'review-required']),
    dependencies: Ids,
  })
  .strict();
export type Condition = z.infer<typeof ConditionSchema>;
export const BranchSchema = z
  .object({
    ...base,
    kind: z.literal('branch'),
    issueId: Id,
    doctrine: z.enum(['MFW', 'Corwin']),
    conditionIds: Ids,
    applicability: z.literal('unresolved'),
  })
  .strict();
export type Branch = z.infer<typeof BranchSchema>;
export const ArgumentSchema = z
  .object({
    ...base,
    kind: z.literal('argument'),
    stance: z.enum(['supports', 'undermines', 'qualifies']),
    label: z.string().min(1),
    propositionIds: Ids,
    conditionIds: Ids,
  })
  .strict();
export type Argument = z.infer<typeof ArgumentSchema>;
export const EvidenceItemSchema = z
  .object({
    ...base,
    kind: z.literal('evidence'),
    factStatus: z.enum(['synthetic-allegation', 'synthetic-assumption', 'missing']),
    text: z.string().min(1),
  })
  .strict();
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;
export const AuthoritySchema = z
  .object({
    ...base,
    kind: z.literal('authority'),
    displayName: z.string().min(1),
    citationLabel: z.string().min(1),
    sourceTextVerified: z.boolean(),
    sourceURL: z.string().url().optional(),
    lastReviewedBy: z.string().optional(),
    lastReviewedAt: Timestamp.optional(),
    passageIds: Ids,
  })
  .strict()
  .superRefine((authority, context) => {
    if (
      authority.sourceTextVerified &&
      (!authority.sourceURL || !authority.lastReviewedBy || !authority.lastReviewedAt)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Authenticated authority requires source URL and explicit review metadata.',
      });
    }
    if (
      !authority.sourceTextVerified &&
      ['verified-primary', 'verified-secondary'].includes(authority.provenance)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Unverified authority cannot carry verified provenance.',
      });
    }
  });
export type Authority = z.infer<typeof AuthoritySchema>;
export const SourcePassageSchema = z
  .object({
    ...base,
    kind: z.literal('passage'),
    authorityId: Id,
    text: z.string().min(1).optional(),
    originalSpeaker: z.string().optional(),
    quotedSpeaker: z.string().optional(),
    quotedCourt: z.string().optional(),
    attributionStatus: z.enum(['unknown', 'unverified', 'human-verified']),
    sourceOffsets: z
      .object({ start: z.number().int().nonnegative(), end: z.number().int().positive() })
      .strict()
      .optional(),
    pinpoint: z.string().optional(),
    sourceURL: z.string().url().optional(),
    sourceTextVerified: z.boolean(),
    lastReviewedBy: z.string().optional(),
    lastReviewedAt: Timestamp.optional(),
  })
  .strict()
  .superRefine((passage, context) => {
    if (
      passage.sourceTextVerified &&
      (!passage.text || !passage.sourceURL || !passage.lastReviewedBy || !passage.lastReviewedAt)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'Authenticated passage requires actual source text, a source URL, and review metadata.',
      });
    }
    if (passage.pinpoint && !passage.sourceTextVerified) {
      context.addIssue({
        code: 'custom',
        message: 'Precise pinpoint is prohibited before source authentication.',
      });
    }
    if (passage.sourceOffsets && passage.sourceOffsets.end <= passage.sourceOffsets.start) {
      context.addIssue({
        code: 'custom',
        message: 'Source offsets must describe a nonempty forward range.',
      });
    }
    if (
      !passage.sourceTextVerified &&
      ['verified-primary', 'verified-secondary'].includes(passage.provenance)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Unverified passage cannot carry verified provenance.',
      });
    }
    if (
      passage.attributionStatus === 'human-verified' &&
      (!passage.sourceTextVerified ||
        !passage.originalSpeaker ||
        !passage.lastReviewedBy ||
        !passage.lastReviewedAt)
    ) {
      context.addIssue({
        code: 'custom',
        message:
          'Human-verified attribution requires authenticated text, speaker, and human review metadata.',
      });
    }
  });
export type SourcePassage = z.infer<typeof SourcePassageSchema>;
export const PropositionSchema = z
  .object({
    ...base,
    kind: z.literal('proposition'),
    claim: z.string().min(1),
    sources: Ids,
    supportLinks: Ids,
    propositionSupportValidated: z.boolean(),
    propositionCompleteness: z.enum(['incomplete', 'bounded-demonstration', 'reviewed']),
    reviewState: z.enum(['unreviewed', 'needs-review', 'human-reviewed']),
    supportReviewedBy: z.string().optional(),
    supportReviewedAt: Timestamp.optional(),
  })
  .strict()
  .superRefine((proposition, context) => {
    if (
      proposition.propositionSupportValidated &&
      (proposition.reviewState !== 'human-reviewed' ||
        !proposition.supportReviewedBy ||
        !proposition.supportReviewedAt)
    ) {
      context.addIssue({
        code: 'custom',
        message: 'Validated legal support requires independent human support review metadata.',
      });
    }
  });
export type Proposition = z.infer<typeof PropositionSchema>;
export const DependencyEdgeSchema = z
  .object({
    id: Id,
    fromId: Id,
    toId: Id,
    relationship: z.enum([
      'depends-on',
      'supports',
      'undermines',
      'qualifies',
      'references',
      'raises',
    ]),
    gatingRule: z
      .enum(['controller-assumption', 'noncontroller-assumption', 'disclosure-input'])
      .optional(),
    illustrative: z.literal(true),
  })
  .strict();
export type DependencyEdge = z.infer<typeof DependencyEdgeSchema>;
export const ScenarioInputsSchema = z
  .object({
    controllerStatus: z.enum(['unknown', 'assumed_controller', 'assumed_noncontroller']),
    materialDisclosureEvidence: z.enum(['unknown', 'synthetic_adverse', 'synthetic_complete']),
  })
  .strict();
export type ScenarioInputs = z.infer<typeof ScenarioInputsSchema>;
export const ScenarioSchema = z
  .object({
    id: Id,
    title: z.string().min(1),
    base: ScenarioInputsSchema.readonly(),
    factOverrides: ScenarioInputsSchema.partial(),
    selectedAt: Timestamp.nullable(),
  })
  .strict();
export type Scenario = z.infer<typeof ScenarioSchema>;
export const AssessmentSchema = z
  .object({
    ...base,
    kind: z.literal('assessment'),
    headline: z.string().min(1),
    status: z.literal('undetermined'),
    unresolvedReasonIds: Ids,
  })
  .strict();
export type Assessment = z.infer<typeof AssessmentSchema>;
export const RevisionEventSchema = z
  .object({
    id: Id,
    timestamp: Timestamp,
    source: z.enum(['scenario-control', 'preset', 'undo', 'reset']),
    changedField: z.enum(['controllerStatus', 'materialDisclosureEvidence', 'scenario']),
    before: ScenarioInputsSchema,
    after: ScenarioInputsSchema,
    affectedIds: Ids,
  })
  .strict();
export type RevisionEvent = z.infer<typeof RevisionEventSchema>;

export type DisplayEntity =
  | Matter
  | Question
  | LegalIssue
  | Condition
  | Branch
  | Argument
  | EvidenceItem
  | Authority
  | SourcePassage
  | Proposition
  | Assessment;
export type EntityKind = DisplayEntity['kind'];
export const FixtureSchema = z
  .object({
    schemaVersion: z.literal(1),
    provider: z.literal('synthetic-fixture'),
    matter: MatterSchema,
    questions: z.array(QuestionSchema).min(3),
    issues: z.array(LegalIssueSchema).min(1),
    conditions: z.array(ConditionSchema).min(2),
    branches: z.array(BranchSchema).length(2),
    arguments: z.array(ArgumentSchema).min(2),
    evidence: z.array(EvidenceItemSchema).min(2),
    authorities: z.array(AuthoritySchema).min(3),
    passages: z.array(SourcePassageSchema),
    propositions: z.array(PropositionSchema).min(1),
    edges: z.array(DependencyEdgeSchema),
    scenarios: z.array(ScenarioSchema),
    assessment: AssessmentSchema,
  })
  .strict();
export type Fixture = z.infer<typeof FixtureSchema>;

export function getFixtureEntities(data: Fixture): DisplayEntity[] {
  return [
    data.matter,
    ...data.questions,
    ...data.issues,
    ...data.conditions,
    ...data.branches,
    ...data.arguments,
    ...data.evidence,
    ...data.authorities,
    ...data.passages,
    ...data.propositions,
    data.assessment,
  ];
}

/** Validate relationships as well as shape before a provider's data can enter a view. */
export function validateFixture(input: unknown): Fixture {
  const data = FixtureSchema.parse(input);
  const entities = getFixtureEntities(data);
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  if (byId.size !== entities.length) throw new Error('Duplicate entity IDs in fixture.');
  const globalIds = [
    ...entities.map((item) => item.id),
    ...data.edges.map((item) => item.id),
    ...data.scenarios.map((item) => item.id),
  ];
  if (new Set(globalIds).size !== globalIds.length)
    throw new Error('Duplicate stable IDs in fixture.');
  const requireRefs = (owner: string, ids: string[], allowedKinds?: EntityKind[]) => {
    for (const id of ids) {
      const target = byId.get(id);
      if (!target) throw new Error(`${owner} references missing entity ${id}.`);
      if (allowedKinds && !allowedKinds.includes(target.kind))
        throw new Error(`${owner} references ${id} with incompatible kind ${target.kind}.`);
    }
  };
  for (const entity of entities) {
    requireRefs(entity.id, entity.relatedIds);
    requireRefs(entity.id, entity.sourceIds, ['authority', 'passage', 'evidence']);
    requireRefs(entity.id, entity.supportingIds, ['argument']);
    requireRefs(entity.id, entity.underminingIds, ['argument']);
    requireRefs(entity.id, entity.evidenceIds, ['evidence']);
    requireRefs(entity.id, entity.questionIds, ['open-question']);
  }
  for (const question of data.questions) {
    requireRefs(question.id, [question.matterId], ['matter']);
    requireRefs(question.id, [question.assessmentId], ['assessment']);
  }
  for (const condition of data.conditions) {
    requireRefs(condition.id, [condition.issueId], ['issue']);
    requireRefs(condition.id, condition.dependencies, ['condition', 'evidence']);
  }
  for (const branch of data.branches) {
    requireRefs(branch.id, [branch.issueId], ['issue']);
    requireRefs(branch.id, branch.conditionIds, ['condition']);
  }
  for (const argument of data.arguments) {
    requireRefs(argument.id, argument.propositionIds, ['proposition']);
    requireRefs(argument.id, argument.conditionIds, ['condition']);
  }
  for (const proposition of data.propositions) {
    requireRefs(proposition.id, proposition.sources, ['authority', 'passage', 'evidence']);
    requireRefs(proposition.id, proposition.supportLinks, ['argument', 'evidence']);
  }
  for (const authority of data.authorities) {
    requireRefs(authority.id, authority.passageIds, ['passage']);
    for (const id of authority.passageIds) {
      const passage = byId.get(id);
      if (passage?.kind === 'passage' && passage.authorityId !== authority.id)
        throw new Error(`Passage ${id} belongs to another authority.`);
    }
  }
  for (const passage of data.passages) {
    requireRefs(passage.id, [passage.authorityId], ['authority']);
    const authority = byId.get(passage.authorityId);
    if (authority?.kind === 'authority' && !authority.passageIds.includes(passage.id))
      throw new Error(`Passage ${passage.id} is absent from its authority's passage list.`);
  }
  for (const edge of data.edges) requireRefs(edge.id, [edge.fromId, edge.toId]);
  requireRefs(data.assessment.id, data.assessment.unresolvedReasonIds, [
    'condition',
    'open-question',
    'authority',
  ]);
  if (new Set(data.branches.map((branch) => branch.doctrine)).size !== 2)
    throw new Error('Fixture requires distinct MFW and Corwin branches.');
  return data;
}

export function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

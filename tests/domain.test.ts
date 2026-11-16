import { describe, expect, it } from 'vitest';
import { entitiesById, fixture, questionIds } from '../src/data/fixture';
import {
  AuthoritySchema,
  PropositionSchema,
  ScenarioInputsSchema,
  SourcePassageSchema,
  baselineInputs,
  createScenarioHistory,
  decodePreferences,
  encodePreferences,
  evaluateScenario,
  getFixtureEntities,
  readPreferences,
  scenarioHistoryReducer,
  validateFixture,
  writePreferences,
  type Fixture,
  type ScenarioInputs,
} from '../src/domain';
import { FixtureReasoningProvider } from '../src/providers/reasoning';

const alternate: ScenarioInputs = {
  controllerStatus: 'assumed_noncontroller',
  materialDisclosureEvidence: 'synthetic_complete',
};
const adverse: ScenarioInputs = {
  ...baselineInputs,
  materialDisclosureEvidence: 'synthetic_adverse',
};
const cloneFixture = (): Fixture => structuredClone(fixture);

describe('coherent hypothetical domain and referential integrity', () => {
  it('validates every fixture relation and builds one normalized entity per stable ID', () => {
    expect(() => validateFixture(fixture)).not.toThrow();
    expect(Object.keys(entitiesById)).toHaveLength(getFixtureEntities(fixture).length);
    for (const entity of getFixtureEntities(fixture)) expect(entitiesById[entity.id]).toBe(entity);
  });

  it('rejects missing related IDs before the UI could navigate to them', () => {
    const invalid = cloneFixture();
    invalid.conditions[0]!.relatedIds.push('missing_entity');
    expect(() => validateFixture(invalid)).toThrow(/missing entity/);
  });

  it('rejects cross-kind references even when the target ID exists', () => {
    const invalid = cloneFixture();
    invalid.arguments[0]!.conditionIds = ['authority_mfw'];
    expect(() => validateFixture(invalid)).toThrow(/incompatible kind/);
  });

  it('rejects duplicate stable IDs across entity and graph-edge namespaces', () => {
    const invalid = cloneFixture();
    invalid.edges[0]!.id = invalid.conditions[0]!.id;
    expect(() => validateFixture(invalid)).toThrow(/Duplicate stable IDs/);
  });

  it('rejects a source passage owned by a different authority', () => {
    const invalid = cloneFixture();
    invalid.authorities[0]!.passageIds = ['passage_corwin_missing'];
    expect(() => validateFixture(invalid)).toThrow(/belongs to another authority/);
  });

  it('makes fictional timing and the absence of doctrine review explicit', () => {
    expect(fixture.matter.fictional).toBe(true);
    expect(fixture.matter.fictionalTransactionDate).toBe('2026-10-20');
    expect(fixture.matter.governingLawAsOf).toBe('2026-10-20');
    expect(fixture.matter.doctrineReviewStatus).toBe('unreviewed');
    expect(fixture.issues.every((issue) => issue.doctrineReviewStatus === 'unreviewed')).toBe(true);
  });

  it('has zero verified authorities, no judicial quotation, and no fabricated pinpoint', () => {
    expect(fixture.authorities).toHaveLength(3);
    expect(
      fixture.authorities.every(
        (authority) =>
          !authority.sourceTextVerified && authority.provenance === 'illustrative-unverified',
      ),
    ).toBe(true);
    for (const passage of fixture.passages) {
      expect(passage.text).toBeUndefined();
      expect(passage.pinpoint).toBeUndefined();
      expect(passage.sourceTextVerified).toBe(false);
      expect(passage.attributionStatus).toBe('unknown');
      expect(passage.summary).toBe('No verified source passage attached.');
    }
    expect(
      fixture.propositions.every(
        (proposition) =>
          !proposition.propositionSupportValidated && proposition.reviewState === 'unreviewed',
      ),
    ).toBe(true);
  });

  it('keeps MFW and Corwin conditions in distinct branches without a universal linear dependency', () => {
    const mfw = fixture.branches.find((branch) => branch.doctrine === 'MFW')!;
    const corwin = fixture.branches.find((branch) => branch.doctrine === 'Corwin')!;
    expect(mfw.conditionIds).toContain('cond_committee_independence');
    expect(corwin.conditionIds).toContain('cond_disclosure_adequacy');
    expect(corwin.conditionIds).not.toContain(mfw.id);
    expect(
      fixture.edges.some(
        (edge) =>
          [mfw.id, corwin.id].includes(edge.fromId) && [mfw.id, corwin.id].includes(edge.toId),
      ),
    ).toBe(false);
  });

  it('prevents mutation of the baseline and nested seed content', () => {
    expect(Object.isFrozen(baselineInputs)).toBe(true);
    expect(Object.isFrozen(fixture)).toBe(true);
    expect(Object.isFrozen(fixture.conditions[0]!.relatedIds)).toBe(true);
    expect(Object.isFrozen(fixture.scenarios[0]!.base)).toBe(true);
    expect(() => fixture.conditions[0]!.relatedIds.push('changed')).toThrow();
  });
});

describe('deterministic illustrative scenario evaluation', () => {
  it('starts undetermined with unresolved required conditions and no change log', () => {
    const result = evaluateScenario(baselineInputs);
    expect(result.assessment.status).toBe('undetermined');
    expect(result.assessment.unresolvedReasonIds).toEqual(
      expect.arrayContaining([
        'cond_controller_status',
        'cond_disclosure_adequacy',
        'cond_stockholder_vote',
        'question_rule_validity',
      ]),
    );
    expect(result.impactedIds).toEqual([]);
    expect(result.changes).toEqual([]);
    expect(Object.keys(result.states)).toHaveLength(Object.keys(entitiesById).length);
  });

  it('propagates adverse disclosure to the exact required condition, argument, and open question', () => {
    const result = evaluateScenario(adverse);
    expect(result.impactedIds).toEqual(
      expect.arrayContaining([
        'cond_disclosure_adequacy',
        'arg_disclosure_vulnerability',
        'question_missing_disclosure',
      ]),
    );
    expect(result.states.cond_disclosure_adequacy!.tone).toBe('coral');
    expect(result.states.arg_disclosure_vulnerability!.label).toBe('Concern strengthened');
    expect(result.assessment.status).toBe('undetermined');
    expect(result.assessment.explanation).toContain('Fictional adverse disclosure evidence');
  });

  it('does not mutate unrelated committee, voting, control, or MFW nodes for disclosure alone', () => {
    const before = evaluateScenario(baselineInputs);
    const after = evaluateScenario(adverse);
    for (const id of [
      'cond_controller_status',
      'cond_stockholder_vote',
      'cond_committee_independence',
      'cond_dual_protections',
      'arg_committee_process',
      'branch_mfw_review',
    ]) {
      expect(after.states[id]).toEqual(before.states[id]);
      expect(after.impactedIds).not.toContain(id);
    }
  });

  it('moves branch availability under the two-input alternate scenario without a legal conclusion', () => {
    const result = evaluateScenario(alternate);
    expect(result.impactedIds).toEqual(
      expect.arrayContaining([
        'cond_controller_status',
        'cond_disclosure_adequacy',
        'branch_corwin_candidate',
        'branch_mfw_review',
      ]),
    );
    expect(result.states.branch_corwin_candidate!.label).toBe('Available for review');
    expect(result.states.branch_mfw_review!.label).toBe('Outside this scenario');
    expect(result.states.cond_disclosure_adequacy!.explanation).toContain('still unreviewed');
    expect(result.assessment.status).toBe('undetermined');
    expect(result.assessment.unresolvedReasonIds).toContain('cond_stockholder_vote');
  });

  it('opens controller-focused exploration while preserving unreviewed process predicates', () => {
    const result = evaluateScenario({ ...baselineInputs, controllerStatus: 'assumed_controller' });
    expect(result.states.branch_mfw_review!.label).toBe('Available for review');
    expect(result.states.branch_corwin_candidate!.label).toBe('Outside this scenario');
    expect(result.assessment.unresolvedReasonIds).toEqual(
      expect.arrayContaining(['cond_committee_independence', 'cond_dual_protections']),
    );
  });

  it('keeps authentic factual questions open after replacing unknowns with fictional assumptions', () => {
    const result = evaluateScenario(alternate);
    expect(result.openQuestionIds).toEqual(questionIds);
    expect(result.states.question_controller!.label).toBe('Assumed, still unverified');
    expect(result.states.question_missing_disclosure!.label).toBe('Legal adequacy unreviewed');
  });

  it('returns independent explanatory changes for the two editable controls', () => {
    const result = evaluateScenario(alternate);
    expect(result.changes).toHaveLength(2);
    expect(result.changes[0]!.field).toBe('controllerStatus');
    expect(result.changes[0]!.affectedIds).toContain('branch_mfw_review');
    expect(result.changes[0]!.affectedIds).not.toContain('cond_disclosure_adequacy');
    expect(result.changes[1]!.field).toBe('materialDisclosureEvidence');
    expect(result.changes[1]!.affectedIds).toContain('cond_disclosure_adequacy');
    expect(result.changes[1]!.affectedIds).not.toContain('cond_controller_status');
    expect(result.changes[0]!.before).toBe('Controller status unresolved');
  });

  it('returns the same result for the same inputs and never changes the immutable seed', () => {
    const seedBefore = JSON.stringify(fixture);
    expect(evaluateScenario(alternate)).toEqual(evaluateScenario(alternate));
    evaluateScenario(adverse);
    expect(JSON.stringify(fixture)).toBe(seedBefore);
    expect(baselineInputs).toEqual({
      controllerStatus: 'unknown',
      materialDisclosureEvidence: 'unknown',
    });
  });

  it('does not let mutation of one returned result contaminate later evaluations', () => {
    const result = evaluateScenario(alternate);
    result.states.cond_controller_status!.label = 'Tampered';
    result.assessment.unresolvedReasonIds.length = 0;
    expect(evaluateScenario(alternate).states.cond_controller_status!.label).toBe(
      'Non-controller assumed',
    );
    expect(evaluateScenario(alternate).assessment.unresolvedReasonIds.length).toBeGreaterThan(0);
  });

  const combinations = (
    ['unknown', 'assumed_controller', 'assumed_noncontroller'] as const
  ).flatMap((controllerStatus) =>
    (['unknown', 'synthetic_adverse', 'synthetic_complete'] as const).map(
      (materialDisclosureEvidence) => ({ controllerStatus, materialDisclosureEvidence }),
    ),
  );
  it.each(combinations)(
    'never asserts legal applicability for $controllerStatus / $materialDisclosureEvidence',
    (inputs) => {
      const result = evaluateScenario(inputs);
      expect(result.assessment.status).toBe('undetermined');
      expect(result.assessment.unresolvedReasonIds).toContain('question_rule_validity');
      expect(result.assessment.unresolvedReasonIds).toContain('cond_stockholder_vote');
      expect(
        Object.values(result.states).some((state) =>
          /^(corwin|mfw) (legally )?applies$/i.test(state.label),
        ),
      ).toBe(false);
      expect(result.assessment.unresolvedReasonIds.every((id) => id in entitiesById)).toBe(true);
      expect(result.impactedIds.every((id) => id in entitiesById)).toBe(true);
    },
  );

  it('rejects unknown controls, missing values, and unsupported states instead of guessing', () => {
    expect(
      ScenarioInputsSchema.safeParse({ ...baselineInputs, materialDisclosureEvidence: 'verified' })
        .success,
    ).toBe(false);
    expect(ScenarioInputsSchema.safeParse({ controllerStatus: 'unknown' }).success).toBe(false);
    expect(
      ScenarioInputsSchema.safeParse({ ...baselineInputs, clientFacts: 'unsolicited text' })
        .success,
    ).toBe(false);
  });
});

describe('safe local preferences and history', () => {
  it('round-trips only the two harmless synthetic controls in a versioned payload', () => {
    const encoded = encodePreferences(alternate);
    expect(JSON.parse(encoded)).toEqual({ version: 1, inputs: alternate });
    expect(decodePreferences(encoded)).toEqual({ inputs: alternate, recovered: false });
  });

  it('uses baseline normally when no local preference is stored', () => {
    expect(decodePreferences(null)).toEqual({ inputs: baselineInputs, recovered: false });
  });

  it.each([
    'not json',
    '{',
    'null',
    '[]',
    '{"version":2,"inputs":{"controllerStatus":"unknown","materialDisclosureEvidence":"unknown"}}',
    '{"version":1,"inputs":{"controllerStatus":"unknown"}}',
  ])('recovers safely from corrupt or incompatible local preference %s', (raw) => {
    expect(decodePreferences(raw)).toEqual({ inputs: baselineInputs, recovered: true });
  });

  it('rejects unexpected freeform data and excessive payloads', () => {
    expect(
      decodePreferences(
        JSON.stringify({
          version: 1,
          inputs: { ...alternate, clientNotes: 'Never persist this.' },
        }),
      ),
    ).toEqual({ inputs: baselineInputs, recovered: true });
    expect(decodePreferences('x'.repeat(2049)).recovered).toBe(true);
  });

  it('copes with unavailable or quota-limited browser storage', () => {
    expect(
      readPreferences({
        getItem: () => {
          throw new Error('Blocked');
        },
      }),
    ).toEqual({ inputs: baselineInputs, recovered: true });
    expect(
      writePreferences(
        {
          setItem: () => {
            throw new Error('Quota');
          },
        },
        alternate,
      ),
    ).toBe(false);
  });

  it('undo and reset restore exactly the original derived baseline', () => {
    const baseline = evaluateScenario(baselineInputs);
    let history = createScenarioHistory();
    history = scenarioHistoryReducer(history, { type: 'set', inputs: adverse });
    history = scenarioHistoryReducer(history, { type: 'set', inputs: alternate });
    history = scenarioHistoryReducer(history, { type: 'undo' });
    expect(evaluateScenario(history.present)).toEqual(evaluateScenario(adverse));
    history = scenarioHistoryReducer(history, { type: 'reset' });
    expect(evaluateScenario(history.present)).toEqual(baseline);
    expect(evaluateScenario(decodePreferences(encodePreferences(history.present)).inputs)).toEqual(
      baseline,
    );
  });

  it('ignores no-op edits and allows undoing a reset without mutating previous state', () => {
    const first = createScenarioHistory();
    expect(scenarioHistoryReducer(first, { type: 'undo' })).toBe(first);
    expect(scenarioHistoryReducer(first, { type: 'set', inputs: baselineInputs })).toBe(first);
    const changed = scenarioHistoryReducer(first, { type: 'set', inputs: alternate });
    const reset = scenarioHistoryReducer(changed, { type: 'reset' });
    expect(scenarioHistoryReducer(reset, { type: 'undo' }).present).toEqual(alternate);
    expect(first.present).toEqual(baselineInputs);
    expect(changed.present).toEqual(alternate);
  });
});

describe('independent source authentication, attribution, and proposition support', () => {
  it('rejects an authority claiming authenticity without a source and explicit review', () => {
    expect(
      AuthoritySchema.safeParse({ ...fixture.authorities[0], sourceTextVerified: true }).success,
    ).toBe(false);
  });

  it('rejects verified provenance badges attached to unverified authorities and passages', () => {
    for (const provenance of ['verified-primary', 'verified-secondary']) {
      expect(AuthoritySchema.safeParse({ ...fixture.authorities[0], provenance }).success).toBe(
        false,
      );
      expect(SourcePassageSchema.safeParse({ ...fixture.passages[0], provenance }).success).toBe(
        false,
      );
    }
  });

  it('rejects fabricated pinpoints and empty authenticated source passages', () => {
    expect(SourcePassageSchema.safeParse({ ...fixture.passages[0], pinpoint: '17' }).success).toBe(
      false,
    );
    expect(
      SourcePassageSchema.safeParse({
        ...fixture.passages[0],
        sourceTextVerified: true,
        sourceURL: 'https://example.invalid/fictional-training-source',
        lastReviewedBy: 'Fictional training reviewer',
        lastReviewedAt: '2026-11-15T12:00:00Z',
      }).success,
    ).toBe(false);
  });

  it('requires authenticated text before a passage may claim human-verified attribution', () => {
    expect(
      SourcePassageSchema.safeParse({
        ...fixture.passages[0],
        attributionStatus: 'human-verified',
        originalSpeaker: 'Fictional training author',
        lastReviewedBy: 'Fictional training reviewer',
        lastReviewedAt: '2026-11-15T12:00:00Z',
      }).success,
    ).toBe(false);
  });

  it('keeps original author and quoted speaker separate in the future passage contract', () => {
    const parsed = SourcePassageSchema.parse({
      ...fixture.passages[0],
      text: 'Invented training quotation from a fictional source; not court-verified.',
      originalSpeaker: 'Fictional training author',
      quotedSpeaker: 'Fictional quoted speaker',
      quotedCourt: 'Fictional training court',
      attributionStatus: 'unverified',
    });
    expect(parsed.originalSpeaker).not.toBe(parsed.quotedSpeaker);
    expect(parsed.sourceTextVerified).toBe(false);
    expect(parsed.provenance).toBe('missing');
  });

  it('cannot infer legal support from an excerpt match or source authenticity', () => {
    expect(
      PropositionSchema.safeParse({ ...fixture.propositions[0], propositionSupportValidated: true })
        .success,
    ).toBe(false);
    expect(
      PropositionSchema.safeParse({
        ...fixture.propositions[0],
        propositionSupportValidated: true,
        reviewState: 'human-reviewed',
      }).success,
    ).toBe(false);
  });
});

describe('explicitly synthetic read-only provider', () => {
  const provider = new FixtureReasoningProvider();
  it('validates externally supplied fixture data before the provider can expose it', () => {
    const invalid = cloneFixture();
    invalid.conditions[0]!.relatedIds.push('missing_entity');
    expect(() => new FixtureReasoningProvider(invalid)).toThrow(/missing entity/);
  });
  it('returns the same fixture entities and distinct decision branches without a network call', async () => {
    expect(provider.mode).toBe('synthetic-fixture');
    expect(await provider.getMatter(fixture.matter.id)).toBe(fixture.matter);
    const analysis = await provider.getQuestionAnalysis(
      fixture.matter.id,
      'question_standard_review',
    );
    expect(analysis.assessment.status).toBe('undetermined');
    const decision = await provider.getDecisionPath(fixture.matter.id, 'question_standard_review');
    expect(decision.branches.map((branch) => branch.doctrine)).toEqual(['MFW', 'Corwin']);
    const source = await provider.getAuthorityDetails('authority_mfw');
    expect(source.passages[0]!.text).toBeUndefined();
  });

  it('rejects unknown matter, question, and authority identifiers explicitly', async () => {
    await expect(provider.getMatter('missing')).rejects.toThrow(/Unknown fixture matter/);
    await expect(provider.getQuestionAnalysis(fixture.matter.id, 'missing')).rejects.toThrow(
      /Unknown question/,
    );
    await expect(provider.getAuthorityDetails('missing')).rejects.toThrow(
      /Unknown fixture authority/,
    );
  });
});

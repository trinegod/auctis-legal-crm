import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  EngineImportError,
  MAX_ENGINE_BYTES,
  parseEngineResult,
  parseEngineText,
} from '../src/engine';
import type { RawEngineResult } from '../src/engine';

import { neutralSnapshotFixture as structuralFixture } from './fixtures/neutral-snapshot';

function rejectMutation(mutate: (data: RawEngineResult) => void) {
  const data = structuralFixture();
  mutate(data);
  expect(() => parseEngineResult(data)).toThrow(EngineImportError);
}

describe('independent immutable engine snapshot normalization', () => {
  it('retains the five-node, seven-edge topology and 28 identities across 48 mentions', () => {
    const snapshot = parseEngineResult(structuralFixture());
    expect(snapshot.nodes).toHaveLength(5);
    expect(snapshot.edges.filter((edge) => edge.relationship === 'depends_on')).toHaveLength(4);
    expect(snapshot.edges.filter((edge) => edge.relationship === 'sequence')).toHaveLength(3);
    expect(snapshot.propositions).toHaveLength(28);
    expect(snapshot.mentions).toHaveLength(48);
    expect(
      snapshot.mentions.filter((mention) => mention.category === 'candidate-legal-source'),
    ).toHaveLength(13);
    expect(
      snapshot.mentions.filter((mention) => mention.category === 'retrieved-legal-context'),
    ).toHaveLength(35);
    expect(snapshot.mentions.flatMap((mention) => mention.raw.citations)).toHaveLength(50);
    expect(snapshot.propositions.flatMap((proposition) => proposition.citations)).toHaveLength(30);
  });

  it('preserves factual, legal-review, proposition-review, and execution statuses separately', () => {
    const snapshot = parseEngineResult(structuralFixture());
    expect(
      snapshot.nodes.every(
        (node) => node.status === 'unresolved' && node.answer_value === 'unknown',
      ),
    ).toBe(true);
    expect(
      snapshot.nodes.every(
        (node) =>
          node.legal_support.status === 'unreviewed' &&
          node.evidence_assessment.status === 'UNRESOLVED',
      ),
    ).toBe(true);
    expect(snapshot.nodes.filter((node) => node.workflowStatus === 'active')).toHaveLength(4);
    expect(snapshot.nodesById['result-check'].workflowStatus).toBe('blocked');
    expect(
      snapshot.mentions.filter((mention) => mention.raw.support_status === 'blocked'),
    ).toHaveLength(4);
    expect(snapshot.raw.matter_evidence).toEqual([]);
    expect(snapshot.raw.decision_path.final_standard).toBe('');
    expect(snapshot.sections.Confidence).toBe('Low; no matter evidence.');
  });

  it('retains exact opaque identifiers and collision-safe occurrence keys', () => {
    const snapshot = parseEngineResult(structuralFixture());
    expect(snapshot.nodesById['scope-check'].externalId).toBe('scope-check');
    const prop = snapshot.propositionsById['fictional-source-a:p0'];
    expect(prop.qualifiedId).toBe('fictional-source-a:p0');
    expect(prop.nodeIds).toEqual(['scope-check', 'result-check']);
    expect(new Set(snapshot.mentions.map((m) => m.id)).size).toBe(48);
    expect(Object.getPrototypeOf(snapshot.propositionsById)).toBe(null);
  });

  it('retains retrieval score/basis per occurrence and excludes only those fields from canonical identity', () => {
    const snapshot = parseEngineResult(structuralFixture());
    const mentions = snapshot.mentions.filter((m) => m.propositionId === 'fictional-source-a:p2');
    expect(mentions.some((m) => m.retrievalScore !== undefined)).toBe(true);
    expect(mentions.some((m) => m.retrievalScore === undefined)).toBe(true);
    expect(snapshot.propositionsById['fictional-source-a:p2'].retrieval_score).toBeUndefined();
    expect(mentions.find((m) => m.sourceField === 'legal_context')?.selectionBasis).toBe(
      'Invented lexical retrieval at node 1.',
    );
  });

  it('preserves exact multiline fragments, separate pages, and attribution without assuming a court speaker', () => {
    const data = structuralFixture();
    const snapshot = parseEngineResult(data);
    const prop = snapshot.propositionsById['fictional-source-a:p27'];
    expect(prop.citationSpans).toHaveLength(2);
    expect(prop.citationSpans[0].verbatim).toBe(
      data.decision_path.nodes[3].legal_context[3].citations[0].verbatim,
    );
    expect(prop.citationSpans[1].page).toBe(29);
    expect(snapshot.propositionsById['fictional-source-a:p0'].attributed_actor).toBe(
      'Fictional lower tribunal',
    );
    expect(snapshot.propositionsById['fictional-source-a:p25'].speaker).toBe('Fictional claimants');
    expect(snapshot.propositionsById['fictional-source-a:p8'].role).toBe('FACT');
    expect(snapshot.raw.matter_evidence).toHaveLength(0);
  });

  it('deduplicates four exact requests while retaining prerequisite and disposition links', () => {
    const snapshot = parseEngineResult(structuralFixture());
    expect(snapshot.missingRecords).toHaveLength(4);
    expect(snapshot.missingRecords[0]).toMatchObject({
      text: 'Request terms.',
      nodeIds: ['scope-check', 'result-check'],
      requiredByNodeIds: ['scope-check'],
    });
    expect(snapshot.nodesById['result-check'].missingRecordIds).toHaveLength(4);
  });

  it('preserves null flags rather than coercing them to false', () => {
    const data = structuralFixture();
    data.decision_path.edges[0].is_active = false;
    const snapshot = parseEngineResult(data);
    expect(snapshot.edges[0].is_active).toBe(false);
    expect(snapshot.edges[1].is_active).toBeNull();
    expect(snapshot.edges.every((edge) => edge.is_eliminated === null)).toBe(true);
  });

  it('retains unknown JSON metadata without mutating/freezing caller data or retaining aliases', () => {
    const data = structuralFixture();
    const extension = { future: { value: ['unchanged'] } };
    data.extension = extension;
    data.decision_path.nodes[0].extra_label = 'Not interpreted';
    const before = JSON.stringify(data);
    const snapshot = parseEngineResult(data);
    expect(JSON.stringify(data)).toBe(before);
    expect(Object.isFrozen(data)).toBe(false);
    extension.future.value[0] = 'caller changed';
    expect(snapshot.raw.extension).toEqual({ future: { value: ['unchanged'] } });
    expect(Object.isFrozen(snapshot.raw.decision_path.nodes[0].legal_context[0].citations)).toBe(
      true,
    );
    expect(Object.isFrozen(snapshot.nodesById)).toBe(true);
    expect(snapshot.warnings.some((warning) => warning.includes('without interpretation'))).toBe(
      true,
    );
  });

  it('allows omitted optional metadata without synthesizing verified attribution', () => {
    const data = structuralFixture();
    for (const node of data.decision_path.nodes)
      for (const prop of [...node.legal_sources, ...node.legal_context]) {
        delete prop.metadata;
        delete prop.attributed_actor;
        delete prop.cited_authority;
        delete prop.source_role;
      }
    const snapshot = parseEngineResult(data);
    expect(
      snapshot.propositions.every(
        (prop) => prop.attributed_actor === undefined && prop.metadata === undefined,
      ),
    ).toBe(true);
  });

  it('preserves script-like strings literally and makes no interpretation', () => {
    const data = structuralFixture();
    const text = '<script>globalThis.executed=true</script> data:text/html,<b>example</b>';
    data.sections.Analysis = text;
    expect(parseEngineText(JSON.stringify(data)).sections.Analysis).toBe(text);
    expect((globalThis as Record<string, unknown>).executed).toBeUndefined();
  });
});

describe('fail-closed shape and trust validation', () => {
  it.each([null, 1, 'value', [], {}, { question: 'Only a question.' }])(
    'rejects an invalid root %#',
    (value) => {
      expect(() => parseEngineResult(value)).toThrow(EngineImportError);
    },
  );
  it('rejects missing nodes and a disposition relabeled as an element', () => {
    rejectMutation((data) => {
      data.decision_path.nodes.pop();
    });
    rejectMutation((data) => {
      data.decision_path.nodes[4].issue_type = 'element';
    });
  });
  it('rejects duplicate node identifiers and dangling graph references', () => {
    rejectMutation((data) => {
      data.decision_path.nodes[1].id = data.decision_path.nodes[0].id;
    });
    rejectMutation((data) => {
      data.decision_path.edges[0].target = 'absent-node';
    });
  });
  it('rejects incorrect dependency direction, sequence-as-dependency, and ordering cycles', () => {
    rejectMutation((data) => {
      const e = data.decision_path.edges[0];
      [e.source, e.target] = [e.target, e.source];
    });
    rejectMutation((data) => {
      data.decision_path.edges[4].relationship = 'depends_on';
    });
    rejectMutation((data) => {
      data.decision_path.edges[4].source = 'choice-check';
    });
  });
  it('rejects malformed or conflicting aggregate all/atom requirements', () => {
    rejectMutation((data) => {
      data.decision_path.nodes[4].requirement_spec = {
        all: [
          { atom: 'scope-check' },
          { atom: 'scope-check' },
          { atom: 'notice-check' },
          { atom: 'choice-check' },
        ],
      };
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].requirement_spec = { atom: 'approval-check' };
    });
    rejectMutation((data) => {
      data.decision_path.nodes[4].depends_on.pop();
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].requirement_spec = { atom: 'scope-check', all: [] };
    });
  });
  it('rejects overlapping, incomplete, duplicate, and dangling execution lists', () => {
    rejectMutation((data) => {
      data.decision_path.execution.active_node_ids.push('result-check');
    });
    rejectMutation((data) => {
      data.decision_path.execution.blocked_node_ids = [];
    });
    rejectMutation((data) => {
      data.decision_path.execution.ordered_node_ids[4] = 'scope-check';
    });
    rejectMutation((data) => {
      data.decision_path.execution.retrieval_targets.node_ids[0] = 'missing';
    });
    rejectMutation((data) => {
      data.decision_path.execution.synthesis_targets.required_sections = [
        'Rule',
        'Rule',
        'Rule',
        'Rule',
      ];
    });
  });
  it('rejects legal-support references to context-only or missing propositions', () => {
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_support.proposition_ids.push('fictional-source-a:p12');
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_support.proposition_ids[0] = 'missing';
    });
  });
  it('rejects inconsistent missing-record requests and missing evidence identifiers', () => {
    rejectMutation((data) => {
      data.decision_path.missing_facts.pop();
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].evidence_assessment.missing = ['absent'];
    });
    rejectMutation((data) => {
      data.decision_path.execution.fact_targets.required[0] = 'Unlinked request.';
    });
  });
  it.each([
    'text',
    'role',
    'source_id',
    'support_status',
    'speaker',
    'attributed_actor',
    'boundary',
    'authority',
    'case_id',
    'source_role',
  ])('rejects canonical duplicate conflict in %s', (field) => {
    rejectMutation((data) => {
      const p = data.decision_path.nodes[0].legal_context[0];
      (p as Record<string, unknown>)[field] = field === 'boundary' ? true : 'Conflicting value';
    });
  });
  it('deeply checks nested metadata, warning, secondary dimension, citation, and unknown-field conflicts', () => {
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_context[0].metadata!.extension = { nested: true };
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_context[0].review_warnings.push('New concern.');
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_context[0].secondary_dimensions.is_legal_conclusion = true;
    });
    rejectMutation((data) => {
      const c = data.decision_path.nodes[0].legal_context[0].citations[0];
      c.verbatim = 'Changed';
      c.char_end = c.char_start + 7;
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_context[0].future_metadata = ['new'];
    });
  });
  it('rejects different propositions assigning conflicting text to the exact same source span', () => {
    rejectMutation((data) => {
      const span = data.decision_path.nodes[0].legal_sources[0].citations[0];
      for (const node of data.decision_path.nodes) {
        for (const proposition of [...node.legal_sources, ...node.legal_context]) {
          if (proposition.id === 'p1') {
            proposition.citations = [{ ...span, verbatim: `X${span.verbatim.slice(1)}` }];
          }
        }
      }
    });
  });
  it('allows shared identical source spans and overlapping nonidentical ranges', () => {
    const data = structuralFixture();
    const span = data.decision_path.nodes[0].legal_sources[0].citations[0];
    for (const node of data.decision_path.nodes) {
      for (const proposition of [...node.legal_sources, ...node.legal_context]) {
        if (proposition.id === 'p1') proposition.citations = [{ ...span }];
        if (proposition.id === 'p2') {
          proposition.citations = [
            {
              ...span,
              char_start: span.char_start + 1,
              char_end: span.char_end + 1,
              verbatim: `X${span.verbatim.slice(1)}`,
            },
          ];
        }
      }
    }
    expect(parseEngineResult(data).propositions.length).toBe(28);
  });
  it('rejects one source/short ID having conflicting qualified IDs, while identical short IDs in different sources are allowed', () => {
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_context[0].qualified_id = 'unrelated:qualified';
    });
    const data = structuralFixture();
    for (const node of data.decision_path.nodes)
      for (const prop of [...node.legal_sources, ...node.legal_context]) {
        if (prop.id === 'p27') {
          prop.source_id = 'another-source';
          prop.id = 'p0';
        }
      }
    expect(parseEngineResult(data).propositions).toHaveLength(28);
  });
  it('rejects missing citation fields, invalid arrays, negative/backward/mismatched offsets', () => {
    rejectMutation((data) => {
      delete (
        data.decision_path.nodes[0].legal_sources[0].citations[0] as Partial<{ page: number }>
      ).page;
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_sources[0].citations[0].char_start = -1;
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_sources[0].citations[0].char_end = 99;
    });
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_sources[0].citations[0].char_end += 1;
    });
    rejectMutation((data) => {
      (data.decision_path.nodes[0].legal_sources[0] as Record<string, unknown>).review_warnings =
        {};
    });
  });
  it('uses Unicode code points for structural offsets without claiming authentication', () => {
    const data = structuralFixture();
    for (const node of data.decision_path.nodes)
      for (const prop of [...node.legal_sources, ...node.legal_context]) {
        if (prop.id === 'p0')
          prop.citations = [{ page: 1, verbatim: 'A😀\nB', char_start: 10, char_end: 14 }];
      }
    expect(
      parseEngineResult(data).propositionsById['fictional-source-a:p0'].citations[0].char_end,
    ).toBe(14);
  });
  it('rejects unsupported resolved/verified statuses and actual matter evidence', () => {
    rejectMutation((data) => {
      (data.decision_path.nodes[0] as Record<string, unknown>).status = 'supported';
    });
    rejectMutation((data) => {
      (data.decision_path.nodes[0].legal_support as Record<string, unknown>).status = 'reviewed';
    });
    rejectMutation((data) => {
      (data as Record<string, unknown>).matter_evidence = [{ id: 'client-file' }];
    });
  });
  it('rejects supplied full source text that the current contract cannot present or authenticate', () => {
    rejectMutation((data) => {
      (data.case_cards[0] as Record<string, unknown>).full_text = 'Invented full source document.';
    });
  });
  it('requires a rejected argument to remain blocked with a visible warning', () => {
    rejectMutation((data) => {
      data.decision_path.nodes[3].legal_context[1].support_status = 'unreviewed';
    });
    rejectMutation((data) => {
      data.decision_path.nodes[3].legal_context[1].review_warnings = [];
    });
  });
  it('rejects contradictory repeated attribution and active/eliminated edge flags', () => {
    rejectMutation((data) => {
      data.decision_path.nodes[0].legal_sources[0].metadata!.attributed_actor = 'Different actor';
    });
    rejectMutation((data) => {
      data.decision_path.edges[0].is_active = true;
      data.decision_path.edges[0].is_eliminated = true;
    });
  });
});

describe('bounded non-sensitive JSON parsing', () => {
  it.each(['', '{', '[1,]', '{"x":1,}', '{"x":01}', '{} trailing', '{"secret":"a\nb"}'])(
    'rejects malformed JSON %# without echoing imported text',
    (text) => {
      expect(() => parseEngineText(text)).toThrow(EngineImportError);
    },
  );
  it.each(['{"x":1,"x":2}', '{"x":1,"\\u0078":2}', '{"outer":{"secret":"a","secret":"b"}}'])(
    'rejects duplicate object keys %# including escaped aliases',
    (text) => {
      expect(() => parseEngineText(text)).toThrow(/duplicate keys/);
    },
  );
  it('rejects prototype keys, accessors, class instances, cycles and nonfinite numbers', () => {
    expect(() => parseEngineText('{"__proto__":{}}')).toThrow(EngineImportError);
    const data = structuralFixture();
    let getterRan = false;
    Object.defineProperty(data, 'hidden', {
      enumerable: true,
      get: () => {
        getterRan = true;
        return 1;
      },
    });
    expect(() => parseEngineResult(data)).toThrow(EngineImportError);
    expect(getterRan).toBe(false);
    expect(() => parseEngineResult(new Date())).toThrow(EngineImportError);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => parseEngineResult(cyclic)).toThrow(EngineImportError);
    rejectMutation((d) => {
      d.unknown = Infinity;
    });
  });
  it('bounds text bytes, recursive depth and unknown metadata', () => {
    expect(() => parseEngineText(' '.repeat(MAX_ENGINE_BYTES + 1))).toThrow(/2 MiB/);
    expect(() => parseEngineText('['.repeat(40) + '0' + ']'.repeat(40))).toThrow(/limits/);
    rejectMutation((data) => {
      data.large = 'x'.repeat(250_001);
    });
  });
  it('returns safe authored error messages without payload contents or validation dumps', () => {
    const data = structuralFixture();
    const secret = 'PRIVATE-SENTINEL-DO-NOT-ECHO';
    data.decision_path.edges[0].target = secret;
    try {
      parseEngineResult(data);
      throw new Error('Expected rejection');
    } catch (error) {
      expect(error).toBeInstanceOf(EngineImportError);
      expect(String(error)).not.toContain(secret);
    }
  });
  it('is deterministic and leaves an independently held valid snapshot unchanged after failure', () => {
    const data = structuralFixture();
    const first = parseEngineResult(data);
    expect(first).toEqual(parseEngineText(JSON.stringify(data)));
    const before = JSON.stringify(first);
    expect(() => parseEngineText('{broken')).toThrow(EngineImportError);
    expect(JSON.stringify(first)).toBe(before);
  });
});

describe.skipIf(!process.env.AUCTIS_ENGINE_SAMPLE)('opt-in external sample (never bundled)', () => {
  it('validates the original structural totals and no-evidence state without printing its content', () => {
    const snapshot = parseEngineText(readFileSync(process.env.AUCTIS_ENGINE_SAMPLE!, 'utf8'));
    // Assert scalar counts only: a failed assertion must never dump the private records.
    expect(snapshot.nodes.length).toBe(5);
    expect(snapshot.edges.length).toBe(7);
    expect(snapshot.propositions.length).toBe(28);
    expect(snapshot.mentions.length).toBe(48);
    expect(snapshot.missingRecords.length).toBe(4);
    expect(snapshot.mentions.flatMap((mention) => mention.raw.citations).length).toBe(50);
    expect(snapshot.propositions.flatMap((proposition) => proposition.citations).length).toBe(30);
    expect(snapshot.raw.matter_evidence.length).toBe(0);
    expect(snapshot.nodes.filter((node) => node.workflowStatus === 'active').length).toBe(4);
    expect(snapshot.nodes.filter((node) => node.workflowStatus === 'blocked').length).toBe(1);
    expect(
      snapshot.mentions.filter((mention) => mention.raw.support_status === 'blocked').length,
    ).toBe(4);
  });
});

import { StrictMode, useRef, useState } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EngineProposition, EngineSnapshot } from '../src/engine';
import { SourceReader } from '../src/features/engine-import/SourceReader';
import type { Selection } from '../src/features/engine-import/inspection-state';

// Display-only synthetic fixture; parser/integrity validation is exercised separately.
// No real source text, private question, source identifier or legal proposition is used.
const nodeId = 'invented:condition-alpha';
const propositionId = 'invented:source-one/proposition-seven';
const mentionId = 'invented:occurrence-candidate-seven';
const firstFragment = '  Invented fragment — “α”.\nA second line 🧭; unfinished  ';
const secondFragment = 'Separate invented fragment.\nDo not join the fragments.';

function fixture(overrides: Partial<EngineProposition> = {}): EngineSnapshot {
  const citations = [firstFragment, secondFragment].map((verbatim, index) => ({
    page: index === 0 ? 7 : 11,
    verbatim,
    char_start: 110 + index * 100,
    char_end: 110 + index * 100 + Array.from(verbatim).length,
  }));
  const proposition: EngineProposition = {
    id: 'invented-P7',
    shortId: 'invented-P7',
    qualified_id: propositionId,
    qualifiedId: propositionId,
    source_id: 'invented:source-one',
    case_id: 'invented:case-one',
    authority: 'Invented authority label',
    text: 'Invented engine statement.\nNot a quotation.',
    role: 'COURT_ANALYSIS',
    speaker: 'Invented reporting speaker',
    attributed_actor: 'Invented attributed actor',
    cited_authority: 'Invented cited authority',
    source_role: 'Invented source role',
    secondary_dimensions: { is_rejected_argument: false, is_legal_conclusion: false },
    boundary: false,
    review_warnings: [],
    support_status: 'unreviewed',
    citations,
    citationSpans: citations.map((citation, index) => ({
      ...citation,
      id: `invented-span-${index}`,
    })),
    mentionIds: [mentionId],
    nodeIds: [nodeId],
    ...overrides,
  };
  return {
    propositionsById: { [propositionId]: proposition },
    nodesById: {
      [nodeId]: { id: nodeId, title: 'Invented condition alpha' },
      'invented:unrelated-node': {
        id: 'invented:unrelated-node',
        title: 'Invented unrelated condition',
      },
    },
    mentions: [
      {
        id: mentionId,
        nodeId,
        propositionId,
        category: 'candidate-legal-source',
        index: 0,
      },
      {
        id: 'invented:occurrence-context-seven',
        nodeId,
        propositionId,
        category: 'retrieved-legal-context',
        index: 0,
      },
      {
        id: 'invented:occurrence-other-proposition',
        nodeId,
        propositionId: 'invented:unrelated-proposition',
        category: 'candidate-legal-source',
        index: 0,
      },
    ],
  } as unknown as EngineSnapshot;
}

const originalShowModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal');
const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open');
    },
  });
});
beforeEach(() => vi.clearAllMocks());
afterAll(() => {
  if (originalShowModal)
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', originalShowModal);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  if (originalClose) Object.defineProperty(HTMLDialogElement.prototype, 'close', originalClose);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
});

function renderReader(
  snapshot = fixture(),
  selection: Selection = { kind: 'proposition', id: propositionId },
) {
  return render(<SourceReader snapshot={snapshot} selection={selection} close={() => {}} />);
}

function ReaderHarness({
  onWorkspaceKey = () => {},
  onClose = () => {},
}: {
  onWorkspaceKey?: () => void;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <div onKeyDown={onWorkspaceKey}>
      <button ref={opener} onClick={() => setOpen(true)}>
        Expand source reader
      </button>
      <button>Other control</button>
      {open && (
        <SourceReader
          snapshot={fixture()}
          selection={{ kind: 'proposition', id: propositionId }}
          openerElement={opener.current}
          close={() => {
            onClose();
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

describe('source reader fidelity and attribution', () => {
  it('preserves every fragment literally and separately, including Unicode and boundary whitespace', () => {
    renderReader();
    const excerpts = screen.getAllByTestId('source-reader-excerpt');
    expect(excerpts).toHaveLength(2);
    expect(excerpts.map((element) => element.textContent)).toEqual([firstFragment, secondFragment]);
    expect(screen.getByText('Fragment 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('Fragment 2 of 2')).toBeInTheDocument();
    expect(
      screen.getByText(`Page 7 · supplied offsets 110–${110 + Array.from(firstFragment).length}`),
    ).toBeInTheDocument();
    expect(
      screen.getByText(`Page 11 · supplied offsets 210–${210 + Array.from(secondFragment).length}`),
    ).toBeInTheDocument();
  });

  it('keeps authority, speaker, attributed actor and cited authority distinct without name inference', () => {
    renderReader();
    const attribution = within(
      screen.getByRole('complementary', { name: 'Supplied attribution and source identity' }),
    );
    expect(attribution.getByText('Invented authority label')).toBeInTheDocument();
    expect(attribution.getByText('Invented reporting speaker')).toBeInTheDocument();
    expect(attribution.getByText('Invented attributed actor')).toBeInTheDocument();
    expect(attribution.getByText('Invented cited authority')).toBeInTheDocument();
    expect(attribution.getByText('Invented source role')).toBeInTheDocument();
    expect(attribution.getByText('invented:source-one')).toBeInTheDocument();
    expect(attribution.getByText('invented:case-one')).toBeInTheDocument();
    expect(attribution.getByText(propositionId)).toBeInTheDocument();
    expect(screen.getByText('Legal support: unreviewed')).toBeInTheDocument();
    expect(screen.getByText('Source authenticity: unverified')).toBeInTheDocument();
    expect(screen.getByText(/original opinion not attached/)).toBeInTheDocument();
  });

  it('labels absent attribution as not supplied instead of borrowing the source authority', () => {
    renderReader(
      fixture({
        speaker: null,
        attributed_actor: undefined,
        cited_authority: null,
        source_role: '',
      }),
    );
    const attribution = within(
      screen.getByRole('complementary', { name: 'Supplied attribution and source identity' }),
    );
    expect(attribution.getAllByText('Not supplied')).toHaveLength(4);
    expect(attribution.getAllByText('Invented authority label')).toHaveLength(1);
  });

  it('renders hostile-looking imported text inertly rather than as HTML', () => {
    const verbatim = '<img src="https://invalid.example/private" onerror="window.test=1">';
    const input = fixture({
      citations: [{ page: 1, char_start: 0, char_end: verbatim.length, verbatim }],
    });
    const before = JSON.stringify(input);
    renderReader(input);
    expect(screen.getByTestId('source-reader-excerpt').textContent).toBe(verbatim);
    expect(document.querySelector('img')).toBeNull();
    expect(JSON.stringify(input)).toBe(before);
  });

  it('preserves blocked/rejected party warnings independently from role and authenticity', () => {
    const warning = 'Invented exact warning.\nAttribution must be reviewed.';
    renderReader(
      fixture({
        role: 'PARTY_ARGUMENT',
        support_status: 'blocked',
        secondary_dimensions: { is_rejected_argument: true, is_legal_conclusion: false },
        review_warnings: [warning],
      }),
    );
    expect(screen.getByText('Party argument, not a court holding.')).toBeInTheDocument();
    expect(screen.getByText('Blocked for legal support.')).toBeInTheDocument();
    expect(screen.getByText('Rejected argument.')).toBeInTheDocument();
    expect(screen.getByText('Legal support: blocked')).toBeInTheDocument();
    expect(screen.getByText('Source authenticity: unverified')).toBeInTheDocument();
    const warningItem = screen
      .getByRole('heading', { name: 'Engine review warnings' })
      .parentElement!.querySelector('li')!;
    expect(warningItem.textContent).toBe(warning);
  });

  it('keeps an unreviewed party argument distinct from a rejected or blocked argument', () => {
    renderReader(fixture({ role: 'PARTY_ARGUMENT' }));
    expect(screen.getByText('Party argument, not a court holding.')).toBeInTheDocument();
    expect(screen.queryByText('Rejected argument.')).not.toBeInTheDocument();
    expect(screen.queryByText('Blocked for legal support.')).not.toBeInTheDocument();
  });

  it('does not present a historical source-case fact as matter evidence', () => {
    renderReader(fixture({ role: 'FACT' }));
    expect(
      screen.getByText('Historical source-case fact, not matter evidence.'),
    ).toBeInTheDocument();
  });
});

describe('source reader occurrence context', () => {
  it.each([
    [mentionId, 'Candidate mention'],
    ['invented:occurrence-context-seven', 'Retrieved context mention'],
  ])('uses only the validated occurrence %s', (id, label) => {
    renderReader(fixture(), {
      kind: 'proposition',
      id: propositionId,
      origin: { nodeId, mentionId: id },
    });
    expect(screen.getByText('Invented condition alpha')).toBeInTheDocument();
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.getByText('A mention category is not a support assessment.')).toBeInTheDocument();
  });

  it.each([
    { nodeId, mentionId: 'invented:missing-mention' },
    { nodeId, mentionId: 'invented:occurrence-other-proposition' },
    { nodeId: 'invented:unrelated-node', mentionId },
  ])('does not infer an origin category for invalid or stale context %j', (origin) => {
    renderReader(fixture(), { kind: 'proposition', id: propositionId, origin });
    expect(
      screen.getByText('Origin context unavailable. Showing the canonical proposition.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Candidate mention')).not.toBeInTheDocument();
    expect(screen.queryByText('Retrieved context mention')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('source-reader-excerpt')).toHaveLength(2);
  });

  it('can describe a linked condition without assigning a mention category', () => {
    renderReader(fixture(), { kind: 'proposition', id: propositionId, origin: { nodeId } });
    expect(screen.getByText('Linked condition · no occurrence selected')).toBeInTheDocument();
    expect(screen.queryByText('Candidate mention')).not.toBeInTheDocument();
  });

  it('does not assign one occurrence to a canonical library selection', () => {
    renderReader();
    expect(
      screen.getByText('Canonical proposition · no single condition-level occurrence selected.'),
    ).toBeInTheDocument();
  });

  it('handles a stale or non-proposition selection without manufacturing source text', () => {
    renderReader(fixture(), { kind: 'node', id: nodeId });
    expect(screen.getByText('No proposition is available for this selection.')).toBeInTheDocument();
    expect(screen.queryByTestId('source-reader-excerpt')).not.toBeInTheDocument();
  });
});

describe('source reader dialog lifecycle', () => {
  it('opens with close focus and Escape does not close its enclosing inspector', async () => {
    const user = userEvent.setup();
    const onWorkspaceKey = vi.fn();
    const onClose = vi.fn();
    render(<ReaderHarness onWorkspaceKey={onWorkspaceKey} onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Expand source reader' });
    await user.click(opener);
    expect(screen.getByRole('dialog', { name: 'Supplied source passages' })).toHaveAttribute(
      'open',
    );
    expect(screen.getByRole('button', { name: 'Close source reader' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onWorkspaceKey).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
  });

  it('returns to the actual pointer opener even when another control remained focused', async () => {
    const user = userEvent.setup();
    render(<ReaderHarness />);
    const opener = screen.getByRole('button', { name: 'Expand source reader' });
    screen.getByRole('button', { name: 'Other control' }).focus();
    fireEvent.click(opener);
    await user.click(screen.getByRole('button', { name: 'Close source reader' }));
    expect(opener).toHaveFocus();
  });

  it('handles native cancel once and restores the opener', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<ReaderHarness onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Expand source reader' });
    await user.click(opener);
    const event = new Event('cancel', { bubbles: true, cancelable: true });
    fireEvent(screen.getByRole('dialog'), event);
    expect(event.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
  });

  it('stays open during StrictMode effect replay and does not report a user close', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <StrictMode>
        <ReaderHarness onClose={onClose} />
      </StrictMode>,
    );
    await user.click(screen.getByRole('button', { name: 'Expand source reader' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('open');
    expect(screen.getByRole('button', { name: 'Close source reader' })).toHaveFocus();
    expect(onClose).not.toHaveBeenCalled();
  });
});

import { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileJson,
  FlaskConical,
  LockKeyhole,
  Search,
  X,
  Cable,
  Compass,
  ChevronDown,
} from 'lucide-react';
import './workspace-orientation.css';

type WorkspaceMode = 'demo' | 'imported';

export function ModeEntry({
  onDemo,
  onImport,
  onConnected,
}: {
  onDemo: () => void;
  onImport: () => void;
  onConnected?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const visibilityFrame = useRef<number | null>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    return () => {
      if (visibilityFrame.current !== null) {
        window.cancelAnimationFrame(visibilityFrame.current);
        visibilityFrame.current = null;
      }
    };
  }, []);

  function keepChoiceVisible(button: HTMLButtonElement) {
    if (visibilityFrame.current !== null) {
      window.cancelAnimationFrame(visibilityFrame.current);
      visibilityFrame.current = null;
    }
    if (!button.matches(':focus-visible')) return;
    // Let native focus scrolling settle first. Some WebKit keyboard transitions leave
    // a choice partly clipped despite scroll-margin; preserve room for its focus ring.
    visibilityFrame.current = window.requestAnimationFrame(() => {
      visibilityFrame.current = null;
      if (
        !button.isConnected ||
        document.activeElement !== button ||
        !button.matches(':focus-visible')
      )
        return;
      const bounds = button.getBoundingClientRect();
      const clearance = 8;
      if (
        bounds.top < clearance ||
        bounds.bottom > window.innerHeight - clearance ||
        bounds.left < clearance ||
        bounds.right > window.innerWidth - clearance
      ) {
        button.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      }
    });
  }

  return (
    <main className="workspace-entry" aria-labelledby="workspace-entry-heading">
      <div className="workspace-entry-inner">
        <header className="workspace-entry-header">
          <div className="workspace-entry-brand" aria-label="AUCTIS — the reasoning workspace">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <path d="M4 26 16 5l12 21M9 19h14" />
            </svg>
            <span>
              AUCTIS<small>THE REASONING WORKSPACE</small>
            </span>
          </div>
          <span className="workspace-entry-edition">DESKTOP PROTOTYPE</span>
        </header>

        <section className="workspace-entry-intro">
          <div>
            <span className="workspace-orientation-kicker">REASONING, OPEN TO INSPECTION</span>
            <h1 id="workspace-entry-heading" ref={heading} tabIndex={-1}>
              Follow the argument.
              <br />
              <span>Keep the source in view.</span>
            </h1>
            <p>
              Explore the conditions behind a legal question, trace propositions to supplied
              material, and see what still needs review. Choose a workspace to begin.
            </p>
          </div>
          <ol className="workspace-entry-path" aria-label="A path through the reasoning">
            <li>
              <span>01</span>
              <div>
                <strong>Understand the question</strong>
                <small>See its conditions and unresolved points.</small>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Inspect the reasoning</strong>
                <small>Follow propositions, sources and attribution.</small>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Keep the gaps in view</strong>
                <small>Distinguish missing material from evidence.</small>
              </div>
            </li>
          </ol>
        </section>

        <div
          className={`workspace-entry-options ${onConnected ? 'workspace-entry-options-connected' : ''}`}
        >
          <article className="workspace-entry-option workspace-entry-demo">
            <div className="workspace-entry-option-top">
              <span className="workspace-orientation-kicker">01 / FICTIONAL SANDBOX</span>
              <FlaskConical size={25} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2>Explore Harborpoint</h2>
            <p>
              Learn the interface through a fictional acquisition. Change illustrative assumptions
              and compare what changes in the reasoning.
            </p>
            <ul>
              <li>Guided tour and reversible scenario controls</li>
              <li>Hypothetical data · zero verified authorities</li>
              <li>No judicial source passages supplied</li>
            </ul>
            <button
              className="workspace-orientation-button workspace-entry-primary"
              onFocus={(event) => keepChoiceVisible(event.currentTarget)}
              onClick={onDemo}
            >
              Explore fictional example <ArrowRight size={18} aria-hidden="true" />
            </button>
            <small>Fictional scenario preferences may be saved on this device.</small>
          </article>

          <article className="workspace-entry-option workspace-entry-import">
            <div className="workspace-entry-option-top">
              <span className="workspace-orientation-kicker">02 / LOCAL RESULT INSPECTION</span>
              <FileJson size={25} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <h2>Inspect a Python result</h2>
            <p>
              Open an already-generated JSON snapshot. Inspect its conditions, proposition
              classifications, supplied fragments and missing-record requests.
            </p>
            <ul>
              <li>Read-only inspection · supported JSON up to 2 MiB</li>
              <li>Source authenticity and legal support remain separate</li>
              <li>Browser memory only · refresh requires re-import</li>
            </ul>
            <button
              className="workspace-orientation-button"
              onFocus={(event) => keepChoiceVisible(event.currentTarget)}
              onClick={onImport}
            >
              Inspect local Python result <ArrowRight size={18} aria-hidden="true" />
            </button>
            <small>No upload or live Python connection. Original sources remain unverified.</small>
          </article>
          {onConnected && (
            <article className="workspace-entry-option workspace-entry-connected">
              <div className="workspace-entry-option-top">
                <span className="workspace-orientation-kicker">03 / LOCAL SERVICE</span>
                <Cable size={25} strokeWidth={1.5} aria-hidden="true" />
              </div>
              <h2>Connected snapshot</h2>
              <p>
                Request the stored Python output from a service on this computer. Explore it through
                the same read-only workspace.
              </p>
              <ul>
                <li>Explicit local request · no automatic loading</li>
                <li>Existing output · no new reasoning or legal verification</li>
                <li>Browser memory only · refresh requires a new request</li>
              </ul>
              <button
                className="workspace-orientation-button"
                onFocus={(event) => keepChoiceVisible(event.currentTarget)}
                onClick={onConnected}
              >
                Open connected snapshot <ArrowRight size={18} aria-hidden="true" />
              </button>
              <small>
                Local development service required. Manual file import remains available.
              </small>
            </article>
          )}
        </div>

        <details className="workspace-entry-explainer">
          <summary>
            <BookOpen size={17} aria-hidden="true" /> What can I do here?
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <p>
            Follow a legal question through its conditions, inspect a selected item in the
            right-hand panel, and examine what source material is actually supplied. An optional
            six-step guide is available inside each loaded workspace.
          </p>
          <p>
            The fictional example offers reversible scenario controls. Saved results are read-only.
            Neither mode runs live legal reasoning, verifies authorities, or accepts client
            documents.
          </p>
        </details>

        <footer className="workspace-entry-footer">
          <span>
            <LockKeyhole size={15} aria-hidden="true" />{' '}
            {onConnected
              ? 'Choose your data source. Fictional and supplied reasoning stay separate.'
              : 'Two separate workspaces. You choose the data.'}
          </span>
          <span>Research interface · attorney review required</span>
        </footer>
      </div>
    </main>
  );
}

export function WorkspaceWelcome({
  mode,
  start,
  skip,
}: {
  mode: WorkspaceMode;
  start: (opener: HTMLElement) => void;
  skip: () => void;
}) {
  return (
    <section className="workspace-welcome" aria-label="Optional workspace introduction">
      <span className="workspace-welcome-icon">
        <Compass size={22} aria-hidden="true" />
      </span>
      <div className="workspace-welcome-copy">
        <h2>From the question to its sources.</h2>
        <p>
          {mode === 'demo'
            ? 'Explore the fictional example in six steps.'
            : 'Inspect this saved result in six steps.'}{' '}
          Replay from Help.
        </p>
      </div>
      <div className="workspace-welcome-actions">
        <button
          className="workspace-orientation-button"
          onClick={(event) => start(event.currentTarget)}
        >
          Start guided tour <ArrowRight size={16} aria-hidden="true" />
        </button>
        <button className="workspace-welcome-skip" onClick={skip}>
          Skip introduction
        </button>
      </div>
    </section>
  );
}

const commonTerms = [
  {
    term: 'Source authenticity',
    meaning:
      'Whether source text and its identity have been checked against the original. A citation or supplied fragment alone does not establish authenticity.',
  },
  {
    term: 'Source attribution',
    meaning:
      'Who a passage or proposition is attributed to. In imported output, authority, speaker, attributed actor and cited authority are separate engine-supplied fields. They do not establish that the court adopted the reasoning.',
  },
  {
    term: 'Legal support',
    meaning:
      'Whether material supports a proposition in the relevant context. Authentic text can still be incomplete, inapplicable or an argument the court rejected.',
  },
  {
    term: 'Factual assessment',
    meaning:
      'What is known, assumed or missing about the matter. Facts reported in a source case are not evidence about the current matter.',
  },
  {
    term: 'Proposition',
    meaning:
      'A statement available for inspection. Its text, attribution, support status and linked material answer different questions; none should substitute for the others.',
  },
] as const;

const modeTerms = {
  demo: [
    {
      term: 'Fictional assumption',
      meaning:
        'An illustrative input in Scenario Lab. Changing it explores the interface; it does not establish a fact or resolve the legal question.',
    },
    {
      term: 'Supporting or undermining role',
      meaning:
        'The part an argument plays in the fictional reasoning. Green and coral identify roles, not correctness or the outcome of a matter.',
    },
    {
      term: 'Source absent',
      meaning:
        'The demo has no authenticated judicial passages to inspect. A named authority is not a verified quotation or validated legal support.',
    },
    {
      term: 'Workflow and Activity',
      meaning:
        'Navigation and scenario changes are interface actions. Activity records input changes from this visit; it is not a durable or approved legal review history.',
    },
  ],
  imported: [
    {
      term: 'Candidate proposition',
      meaning:
        'A condition-level mention selected as a possible legal source by the engine. Candidate describes this occurrence, not verified legal support.',
    },
    {
      term: 'Retrieved context',
      meaning:
        'Material retrieved for a condition. Its presence does not establish that it supports the rule. The same proposition may appear in more than one mention category.',
    },
    {
      term: 'Workflow availability',
      meaning:
        'Whether the engine marks a condition active for investigation or pending prerequisites. Workflow availability and investigation priority are separate from the legal answer.',
    },
    {
      term: 'Investigation order',
      meaning:
        'The supplied sequence for exploring conditions. Dashed sequence links differ from solid prerequisite links; following an order does not satisfy a prerequisite.',
    },
    {
      term: 'Prerequisite',
      meaning:
        'A condition required before a linked determination can proceed. It describes dependency, not proof that a condition is met. Solid prerequisite links differ from dashed investigation-order links.',
    },
    {
      term: 'Missing record',
      meaning:
        'A factual record or item the engine requests for assessment. It is not an uploaded document, evidence on file or a completed request.',
    },
    {
      term: 'Engine summary',
      meaning:
        'Imported prose describing the engine’s account, shown in Engine Synthesis. Its rule, analysis and confidence text are unreviewed output, not an authenticated source or a resolved legal conclusion.',
    },
    {
      term: 'Unresolved',
      meaning:
        'The imported result or condition has no resolved answer in this snapshot. Selection, a citation or an active workflow does not change that status.',
    },
    {
      term: 'No matter evidence',
      meaning:
        'No source-linked documents or factual evidence about the current matter were supplied in the supported snapshot. Judicial source passages and historical source-case facts do not fill that gap.',
    },
    {
      term: 'Unreviewed and blocked',
      meaning:
        'Read the label’s scope. A proposition blocked for legal support must not be treated as an accepted rule. A workflow blocked by prerequisites does not establish a negative legal answer.',
    },
  ],
} satisfies Record<WorkspaceMode, { term: string; meaning: string }[]>;

const quickStarts = {
  demo: [
    ['Workspace', 'Select a condition in the graph or Outline and read its inspector.'],
    ['Arguments', 'Compare supporting and undermining reasoning; a role is not a verdict.'],
    [
      'Authorities',
      'Inspect the source-absence and attribution boundaries. No judicial passages are supplied.',
    ],
    ['Open Questions', 'Review the evidence and legal questions that remain unresolved.'],
    [
      'Scenario Lab',
      'Try a fictional assumption, Compare baseline, then Undo change or Restore baseline.',
    ],
  ],
  imported: [
    [
      'Workspace or Decision Path',
      'Select a condition and read its independent legal, factual and workflow states.',
    ],
    [
      'Candidate propositions and Retrieved context',
      'Use the inspector shortcuts. Keep the occurrence category distinct from the proposition’s role and support.',
    ],
    [
      'Supplied passages',
      'Select a proposition, then choose Read (Expand source reader) for its exact fragments, attribution and page/offset metadata. The original source is not attached. Close the reader, then use Back through inspection history to restore the previous view, filters and inspection.',
    ],
    [
      'Missing Records',
      'Follow the linked factual requests. Reading a request does not satisfy it or add evidence.',
    ],
    [
      'Source Library and Engine Synthesis',
      'Find other propositions or read the engine’s unreviewed account. Neither view verifies the result.',
    ],
  ],
} satisfies Record<WorkspaceMode, [string, string][]>;

export function WorkspaceHelp({
  mode,
  close,
  snapshotPresent = false,
  connected = false,
  openerElement,
  onGuide,
}: {
  mode: WorkspaceMode;
  close: () => void;
  snapshotPresent?: boolean;
  connected?: boolean;
  openerElement?: HTMLElement | null;
  onGuide?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closed = useRef(false);
  const titleId = useId();
  const introductionId = useId();
  const searchId = useId();
  const [query, setQuery] = useState('');
  const terms = [
    ...commonTerms,
    ...modeTerms[mode],
    ...(connected
      ? [
          {
            term: 'Connected snapshot (local)',
            meaning:
              'An explicit local HTTP request retrieves stored output. It does not execute the Python reasoning engine, authenticate sources or resolve legal questions. Loading validates structure and internal references only.',
          },
        ]
      : []),
  ];
  const filteredTerms = terms.filter(({ term, meaning }) =>
    `${term} ${meaning}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    const element = dialog.current;
    opener.current =
      openerElement ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (element && !element.open) element.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      if (element?.open) element.close();
      if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, [openerElement]);

  function requestClose() {
    if (closed.current) return;
    closed.current = true;
    dialog.current?.close();
    close();
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  }

  return (
    <dialog
      ref={dialog}
      className="workspace-help"
      aria-labelledby={titleId}
      aria-describedby={introductionId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        requestClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          requestClose();
        }
      }}
    >
      <header className="workspace-help-header">
        <div>
          <span className="workspace-orientation-kicker">
            <BookOpen size={15} aria-hidden="true" /> WORKSPACE FIELD GUIDE
          </span>
          <h2 id={titleId}>Read the reasoning with context.</h2>
        </div>
        <button
          ref={closeButton}
          className="workspace-help-close"
          onClick={requestClose}
          aria-label="Close workspace help"
        >
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      <div className="workspace-help-body">
        <div className="workspace-help-context">
          <span className="workspace-help-mode">
            {mode === 'demo'
              ? 'Fictional Harborpoint demo'
              : connected
                ? 'Connected snapshot (local)'
                : 'Imported Python Result'}
          </span>
          <p id={introductionId}>
            {mode === 'demo'
              ? 'A hypothetical example for exploring the interface. Scenario changes do not establish facts or legal conclusions.'
              : 'A read-only view of an already-generated local snapshot. Structure checks do not authenticate sources or validate legal support.'}
          </p>
          {mode === 'imported' && !snapshotPresent && (
            <p className="workspace-help-empty">
              {connected
                ? 'No result is loaded. Close this guide and select Load from local service, or choose a supported Python JSON file.'
                : 'No result is loaded. Close this guide and choose a supported Python JSON file to use the inspection routes below.'}
            </p>
          )}
        </div>

        <section className="workspace-help-start" aria-labelledby={`${titleId}-start`}>
          <span className="workspace-orientation-kicker">OPTIONAL QUICK START</span>
          <h3 id={`${titleId}-start`}>A path through the workspace</h3>
          <p>
            {onGuide
              ? 'Follow six optional steps in the real workspace, or use the reference below at your own pace.'
              : 'Close this guide to try these steps. Reopen Help whenever you need it.'}
          </p>
          {onGuide && (
            <button
              className="workspace-orientation-button workspace-help-replay"
              onClick={() => {
                requestClose();
                onGuide();
              }}
            >
              <Compass size={18} aria-hidden="true" /> Replay guide{' '}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          <ol>
            {quickStarts[mode].map(([label, description]) => (
              <li key={label}>
                <strong>{label}</strong>
                <span>{description}</span>
              </li>
            ))}
          </ol>
          <p className="workspace-help-boundary">
            This is interface exploration, not a legal review checklist. Selecting or reading a
            record does not verify it or change its status.
          </p>
        </section>

        <section className="workspace-help-glossary" aria-labelledby={`${titleId}-terms`}>
          <span className="workspace-orientation-kicker">KEEP THE DISTINCTIONS VISIBLE</span>
          <h3 id={`${titleId}-terms`}>Workspace terms</h3>
          <label className="workspace-help-search" htmlFor={searchId}>
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search workspace terms</span>
            <input
              id={searchId}
              type="search"
              placeholder="Find a term or distinction…"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </label>
          <span className="workspace-help-result-count" role="status">
            {filteredTerms.length} of {terms.length} terms
          </span>
          <dl>
            {filteredTerms.map(({ term, meaning }) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
          {filteredTerms.length === 0 && (
            <p className="workspace-help-no-results">
              No matching terms. Try “source” or “support”.
            </p>
          )}
        </section>

        <section className="workspace-help-session" aria-labelledby={`${titleId}-session`}>
          <h3 id={`${titleId}-session`}>Your data and this visit</h3>
          <p>
            {mode === 'demo'
              ? 'Only fictional scenario preferences are saved on this device. Activity is limited to this visit. The Tour and Colors guide describe this fictional mode. Guide progress is not saved.'
              : connected
                ? 'A local service reads its configured snapshot on request. No source content is uploaded. The received result stays in browser memory. Returning to the fictional demo retains it for this session. Clear import removes the browser copy, not the stored file. Refresh requires an explicit new request. No live Python reasoning is executed.'
                : 'Imported data stays in browser memory, with no upload or live Python connection. Returning to the fictional demo retains the import for this session. Clear import removes it from the workspace, not from your disk. Refresh requires re-import.'}
          </p>
          <p>
            Escape closes this help first. Use Tab and Shift+Tab to move through its controls. In
            the workspace,{' '}
            {mode === 'imported'
              ? 'use the inspector’s labeled shortcuts to reach its sections.'
              : 'use Graph or Outline to select a reasoning item, then read its inspector.'}
          </p>
        </section>
      </div>
      <footer className="workspace-help-footer">
        <span>Source presence ≠ verified support</span>
        <button className="workspace-orientation-button" onClick={requestClose}>
          Return to workspace <ArrowRight size={17} aria-hidden="true" />
        </button>
      </footer>
    </dialog>
  );
}

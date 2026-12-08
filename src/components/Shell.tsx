import { useEffect, useRef, useState } from 'react';
import {
  Network,
  Route,
  GitFork,
  LibraryBig,
  CircleHelp,
  FlaskConical,
  History,
  Search,
  ArrowUpRight,
  LockKeyhole,
  ShieldCheck,
  X,
  BookOpen,
  Download,
  ChevronRight,
  Compass,
  Palette,
  FileJson,
} from 'lucide-react';
import { entitiesById, fixture } from '../data/fixture';
import { formatDate } from '../state/formatDate';
import { useWorkspace, viewLabels } from '../state/workspace';
import { Badge } from './primitives';
import { focusGuideReturn } from './guide-context';
const navItems = [
  { view: 'workspace', icon: Network },
  { view: 'decision-path', icon: Route },
  { view: 'arguments', icon: GitFork },
  { view: 'authorities', icon: LibraryBig },
  { view: 'open-questions', icon: CircleHelp },
  { view: 'scenarios', icon: FlaskConical },
  { view: 'activity', icon: History },
] as const;
export function Sidebar({
  openAbout,
  openImport,
  openHome,
}: {
  openAbout: (opener: HTMLElement) => void;
  openImport: (opener: HTMLElement) => void;
  openHome: () => void;
}) {
  const { view, evaluation } = useWorkspace();
  return (
    <aside className="sidebar">
      <a className="brand" href="#/workspace" aria-label="AUCTIS workspace">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32">
            <path d="M4 26 16 5l12 21M9 19h14" />
          </svg>
        </span>
        <span>
          AUCTIS<small>THE REASONING WORKSPACE</small>
        </span>
      </a>
      <div className="rail-label">CURRENT MATTER</div>
      <a className="matter-switch" href="#/workspace">
        <span className="matter-monogram">H</span>
        <span>
          <strong>Harborpoint</strong>
          <small>Acquisition review</small>
        </span>
        <ChevronRight size={15} />
      </a>
      <div className="rail-label nav-label">ANALYSIS</div>
      <nav aria-label="Main navigation">
        {navItems.map(({ view: id, icon: Icon }) => (
          <a
            key={id}
            href={`#/${id}`}
            className={view === id ? 'active' : ''}
            aria-current={view === id ? 'page' : undefined}
          >
            <Icon size={18} aria-hidden="true" />
            <span>{viewLabels[id]}</span>
            {id === 'open-questions' && (
              <span className="nav-count">{evaluation.openQuestionIds.length}</span>
            )}
            {id === 'scenarios' && <span className="new-dot" aria-hidden="true" />}
          </a>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button className="about-button sidebar-mode-control" onClick={openHome}>
          <Compass size={16} aria-hidden="true" /> Choose workspace
        </button>
        <button
          className="about-button sidebar-import"
          onClick={(event) => openImport(event.currentTarget)}
        >
          <FileJson size={16} aria-hidden="true" />
          Import Python Result
          <ArrowUpRight size={14} aria-hidden="true" />
        </button>
        <div className="local-card">
          <LockKeyhole size={17} />
          <strong>A local demo workspace</strong>
          <p>
            Fictional matter. Local preferences.
            <br />
            No client data or live services.
          </p>
        </div>
        <button className="about-button" onClick={(event) => openAbout(event.currentTarget)}>
          <ShieldCheck size={16} />
          About this prototype
          <ArrowUpRight size={14} />
        </button>
        <div className="rail-footer">
          <span>DESIGN EXPLORATION</span>
          <span>v0.2</span>
        </div>
      </div>
    </aside>
  );
}
export function Topbar({
  active = true,
  openAbout,
  openTour,
  openColors,
  openHelp,
}: {
  active?: boolean;
  openAbout: (opener: HTMLElement) => void;
  openTour: (opener: HTMLElement) => void;
  openColors: (opener: HTMLElement) => void;
  openHelp: (opener: HTMLElement) => void;
}) {
  const { select, view, evaluation, inputs } = useWorkspace();
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const results = query.trim()
    ? Object.values(entitiesById)
        .filter((e) => `${e.title} ${e.summary}`.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 7)
    : [];
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (!active) return;
      if ((event.metaKey || event.ctrlKey) && event.key === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [active]);
  function exportSummary() {
    const text = [
      'AUCTIS — ILLUSTRATIVE DEMO ONLY',
      'Hypothetical data. Provisional — attorney review required.',
      'No verified authorities. No legal advice or backend integration.',
      '',
      `Harborpoint acquisition — fictional transaction ${fixture.matter.fictionalTransactionDate}`,
      `Law-as-of: ${fixture.matter.governingLawAsOf} (unreviewed)`,
      '',
      evaluation.assessment.headline,
      evaluation.assessment.explanation,
      '',
      'Fictional inputs:',
      JSON.stringify(inputs, null, 2),
      '',
      'Impacted stable IDs:',
      ...evaluation.impactedIds,
      '',
      'Unresolved questions:',
      ...evaluation.openQuestionIds.map((id) => entitiesById[id].title),
    ].join('\n');
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'AUCTIS-ILLUSTRATIVE-summary.txt';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <header className="topbar">
      <div className="top-breadcrumb">
        <span>Matters</span>
        <ChevronRight size={13} />
        <strong>Harborpoint</strong>
        <ChevronRight size={13} />
        <span>{viewLabels[view]}</span>
      </div>
      <div className="top-actions">
        <button className="guide-launch" onClick={(event) => openHelp(event.currentTarget)}>
          <CircleHelp size={16} /> Help
        </button>
        <button
          className="guide-launch"
          data-guide-launch
          onClick={(event) => openTour(event.currentTarget)}
        >
          <Compass size={16} /> Tour
        </button>
        <button className="guide-launch" onClick={(event) => openColors(event.currentTarget)}>
          <Palette size={16} /> Colors
        </button>
        <div className="search-wrap">
          <Search size={16} aria-hidden="true" />
          <input
            ref={searchRef}
            aria-label="Find in this demo"
            placeholder="Find in this demo…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setQuery('');
            }}
          />
          <kbd>⌘ K</kbd>
          {query && (
            <div className="search-results" aria-label="Search results">
              <span className="eyebrow">FICTIONAL MATTER ONLY</span>
              {results.length ? (
                results.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => {
                      select(e.id);
                      setQuery('');
                      searchRef.current?.focus();
                    }}
                  >
                    <span>
                      {e.title}
                      <small>{e.kind.replaceAll('_', ' ')}</small>
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                ))
              ) : (
                <p>No matching items. Try “disclosure”.</p>
              )}
              <button className="search-dismiss" onClick={() => setQuery('')}>
                Close search <X size={14} />
              </button>
            </div>
          )}
        </div>
        <button
          className="icon-button export-button"
          aria-label="Export illustrative summary"
          title="Export illustrative summary"
          onClick={exportSummary}
        >
          <Download size={18} />
        </button>
        <button
          className="avatar"
          onClick={(event) => openAbout(event.currentTarget)}
          aria-label="About this local demo"
        >
          SA
        </button>
      </div>
    </header>
  );
}
export function MatterHeader() {
  const { navigate, evaluation, inputs } = useWorkspace();
  const modified =
    inputs.controllerStatus !== 'unknown' || inputs.materialDisclosureEvidence !== 'unknown';
  return (
    <section className="matter-header">
      <div className="matter-kicker">
        <span>HARBORPOINT ACQUISITION</span>
        <span className="kicker-separator">/</span>
        <span>DELAWARE · CORPORATE</span>
        <span className="example-label">EXAMPLE QUESTION</span>
        <Badge tone="amber">Hypothetical demo data</Badge>
      </div>
      <div className="question-heading">
        <div>
          <h1 data-guide="question">What shapes the standard of review?</h1>
          <p>Inspect the conditions, challenge the reasoning, and explore what changes.</p>
        </div>
        <button className="button primary" onClick={() => navigate('scenarios')}>
          <FlaskConical size={17} />
          Explore a scenario
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="assessment-strip">
        <span className="assessment-indicator">
          <CircleHelp size={19} />
        </span>
        <div>
          <strong>Undetermined</strong>
          <span>
            {evaluation.assessment.headline.toLowerCase().includes('undetermined')
              ? 'Material conditions remain unresolved.'
              : evaluation.assessment.headline}
          </span>
        </div>
        <button className="text-button" onClick={() => navigate('open-questions')}>
          {evaluation.openQuestionIds.length} open questions
          <ChevronRight size={15} />
        </button>
        <Badge tone={modified ? 'blue' : 'neutral'}>
          {modified ? 'Exploring a scenario' : 'Baseline scenario'}
        </Badge>
      </div>
      <div className="trust-line">
        <ShieldCheck size={13} />
        <span>Provisional — attorney review required</span>
        <span className="trust-dot">·</span>
        <span>Legal-rule validity unreviewed</span>
      </div>
    </section>
  );
}
export function AboutDialog({
  close,
  openerElement,
}: {
  close: () => void;
  openerElement?: HTMLElement | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const capturedOpener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const element = ref.current;
    const opener =
      openerElement ??
      capturedOpener.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    capturedOpener.current = opener;
    if (element && !element.open) element.showModal();
    return () => focusGuideReturn(opener, null);
  }, [openerElement]);
  return (
    <dialog ref={ref} className="about-dialog" aria-labelledby="about-title" onClose={close}>
      <div className="dialog-heading">
        <span className="eyebrow">AUCTIS / DESIGN EXPLORATION</span>
        <button
          className="icon-button"
          aria-label="Close prototype details"
          onClick={() => ref.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <BookOpen size={32} className="blue-icon" />
      <h2 id="about-title">Reasoning you can inspect.</h2>
      <p>
        This front-end experiment shows how an attorney could navigate a question, examine competing
        reasoning, and compare fictional scenarios.
      </p>
      <div className="dialog-notice">
        <strong>Hypothetical data. Illustrative logic.</strong>
        <p>
          No legal advice, verified authorities, live AI, or connection to the separate Python
          research prototype.
        </p>
      </div>
      <dl className="metadata">
        <div>
          <dt>Fictional transaction date</dt>
          <dd>{formatDate(fixture.matter.fictionalTransactionDate, true)}</dd>
        </div>
        <div>
          <dt>Governing law as of</dt>
          <dd>{formatDate(fixture.matter.governingLawAsOf, true)} · unreviewed</dd>
        </div>
        <div>
          <dt>Legal-rule validity</dt>
          <dd>Unreviewed</dd>
        </div>
        <div>
          <dt>Verified authorities</dt>
          <dd>0</dd>
        </div>
        <div>
          <dt>Data storage</dt>
          <dd>Two demo preferences, on this device</dd>
        </div>
      </dl>
      <p className="muted">
        A qualified Delaware-law practitioner must review doctrine, source text, attribution and
        applicability before any substantive legal use. No real client facts should be entered.
      </p>
      <button className="button primary" onClick={() => ref.current?.close()}>
        Return to workspace
      </button>
    </dialog>
  );
}

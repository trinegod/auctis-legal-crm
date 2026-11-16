import { useEffect, useRef, useState } from 'react';
import { PanelRightClose, PanelRightOpen, LockKeyhole } from 'lucide-react';
import { Sidebar, Topbar, MatterHeader, AboutDialog } from './components/Shell';
import { ColorGuide, WorkspaceGuide } from './components/WorkspaceGuide';
import { Inspector } from './components/Inspector';
import { entityView } from './state/entityView';
import { EntityCard } from './components/EntityCard';
import { authorityIds, fixture } from './data/fixture';
import { formatDate } from './state/formatDate';
import { Workspace } from './views/Workspace';
import {
  DecisionPath,
  Arguments,
  Authorities,
  OpenQuestions,
  Activity,
} from './views/ReasoningViews';
import { Scenarios } from './views/Scenarios';
import { useWorkspace, viewLabels } from './state/workspace';
export function App() {
  const { view, selectedId, announcement, evaluation } = useWorkspace();
  const [about, setAbout] = useState(false);
  const [tour, setTour] = useState(false);
  const [colors, setColors] = useState(false);
  const guideOpener = useRef<HTMLElement | null>(null);
  const initialInspector = useRef(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const mainRef = useRef<HTMLDivElement>(null);
  const lastView = useRef(view);
  function openTour() {
    guideOpener.current = document.activeElement as HTMLElement;
    initialInspector.current = inspectorOpen;
    setInspectorOpen(true);
    setTour(true);
  }
  function closeTour() {
    setTour(false);
    requestAnimationFrame(() => {
      setInspectorOpen(initialInspector.current);
      guideOpener.current?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    if (view !== lastView.current) {
      mainRef.current?.focus({ preventScroll: true });
      lastView.current = view;
    }
  }, [view]);
  useEffect(() => {
    setInspectorOpen(true);
  }, [selectedId]);
  const views = {
    workspace: <Workspace />,
    'decision-path': <DecisionPath />,
    arguments: <Arguments />,
    authorities: <Authorities />,
    'open-questions': <OpenQuestions />,
    scenarios: <Scenarios />,
    activity: <Activity />,
  };
  const visibleIds: Record<string, string[]> = {
    workspace: [
      'assessment_standard_review',
      'cond_controller_status',
      'cond_disclosure_adequacy',
      'cond_stockholder_vote',
      'arg_disclosure_completeness',
      'arg_disclosure_vulnerability',
    ],
    'decision-path': [
      'cond_controller_status',
      'branch_mfw_review',
      'branch_corwin_candidate',
      'cond_dual_protections',
      'cond_committee_independence',
      'cond_disclosure_adequacy',
      'cond_stockholder_vote',
    ],
    arguments: [
      'assessment_standard_review',
      'arg_disclosure_completeness',
      'arg_committee_process',
      'arg_disclosure_vulnerability',
      'arg_controller_ambiguity',
    ],
    authorities: authorityIds,
    'open-questions': evaluation.openQuestionIds,
    scenarios: [],
    activity: [],
  };
  const showSelectedReference =
    view === entityView(selectedId) && !visibleIds[view].includes(selectedId);
  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
          mainRef.current?.scrollIntoView({ block: 'start' });
        }}
      >
        Skip to reasoning workspace
      </a>
      <div className="app-shell">
        <Sidebar openAbout={() => setAbout(true)} />
        <div className="app-main">
          <Topbar
            openAbout={() => setAbout(true)}
            openTour={openTour}
            openColors={() => setColors(true)}
          />
          <main id="main-content">
            <MatterHeader />
            <div className={`analysis-layout ${!inspectorOpen ? 'inspector-hidden' : ''}`}>
              <div
                className="view-container"
                ref={mainRef}
                tabIndex={-1}
                aria-label={viewLabels[view]}
              >
                {showSelectedReference && (
                  <section className="selected-context">
                    <span className="eyebrow">SELECTED REFERENCE · LINKED TO THIS VIEW</span>
                    <EntityCard id={selectedId} />
                  </section>
                )}
                {views[view]}
              </div>
              {inspectorOpen && <Inspector />}
              <button
                className="inspector-toggle"
                aria-label={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
                aria-expanded={inspectorOpen}
                onClick={() => setInspectorOpen((value) => !value)}
              >
                {inspectorOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
                <span>{inspectorOpen ? 'Hide inspector' : 'Show inspector'}</span>
              </button>
            </div>
          </main>
          <footer className="app-footer">
            <span>
              <LockKeyhole size={12} />
              LOCAL FRONTEND PROTOTYPE
            </span>
            <span>
              Transaction: {formatDate(fixture.matter.fictionalTransactionDate)}{' '}
              <span className="trust-dot">·</span> Law as of:{' '}
              {formatDate(fixture.matter.governingLawAsOf)} · unreviewed
            </span>
            <span>0 verified authorities</span>
          </footer>
        </div>
      </div>
      <div className="persistent-trust">
        <span>Hypothetical demo data</span>
        <span>Provisional — attorney review required</span>
        <span>0 verified authorities</span>
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
      {about && <AboutDialog close={() => setAbout(false)} />}
      {tour && <WorkspaceGuide close={closeTour} />}
      {colors && <ColorGuide close={() => setColors(false)} />}
    </>
  );
}

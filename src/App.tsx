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
import { EngineImportApp } from './features/engine-import/EngineImportApp';
import { ModeEntry, WorkspaceHelp, WorkspaceWelcome } from './components/WorkspaceOrientation';
import { fictionalGuideSteps } from './components/attorney-guide';
import { captureGuideViewport, focusGuideReturn } from './components/guide-context';
import { isLocalSnapshotConfigured } from './features/engine-import/local-snapshot-config';
export function App() {
  const [entry, setEntry] = useState(true);
  const [imported, setImported] = useState(false);
  const [opened, setOpened] = useState(false);
  const [acquisition, setAcquisition] = useState<'file' | 'connected'>('file');
  const connectedAvailable = isLocalSnapshotConfigured();
  const opener = useRef<HTMLElement | null>(null);
  const demoScroll = useRef(0);
  function enterDemo() {
    setEntry(false);
    setImported(false);
    requestAnimationFrame(() => {
      window.scrollTo({ top: demoScroll.current, behavior: 'instant' });
      document.getElementById('main-content')?.focus({ preventScroll: true });
    });
  }
  return (
    <>
      {entry && (
        <ModeEntry
          onDemo={enterDemo}
          onImport={() => {
            setAcquisition('file');
            setOpened(true);
            setImported(true);
            setEntry(false);
          }}
          onConnected={
            connectedAvailable
              ? () => {
                  setAcquisition('connected');
                  setOpened(true);
                  setImported(true);
                  setEntry(false);
                }
              : undefined
          }
        />
      )}
      <div hidden={imported || entry}>
        <FictionalApp
          active={!imported && !entry}
          openHome={() => {
            demoScroll.current = window.scrollY;
            setEntry(true);
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          openImport={(button) => {
            setAcquisition('file');
            opener.current = button;
            demoScroll.current = window.scrollY;
            setOpened(true);
            setImported(true);
          }}
        />
      </div>
      {opened && (
        <div hidden={!imported || entry}>
          <EngineImportApp
            active={imported && !entry}
            acquisition={acquisition}
            connectedAvailable={connectedAvailable}
            returnHome={() => {
              setEntry(true);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            returnToDemo={() => {
              setImported(false);
              requestAnimationFrame(() => {
                window.scrollTo({ top: demoScroll.current, behavior: 'auto' });
                (opener.current?.isConnected
                  ? opener.current
                  : document.getElementById('main-content')
                )?.focus({ preventScroll: true });
              });
            }}
          />
        </div>
      )}
    </>
  );
}
function FictionalApp({
  active,
  openImport,
  openHome,
}: {
  active: boolean;
  openImport: (opener: HTMLElement) => void;
  openHome: () => void;
}) {
  const { view, selectedId, announcement, evaluation, previewNavigation, preserveNavigation } =
    useWorkspace();
  const [about, setAbout] = useState(false);
  const [tour, setTour] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [tourRevision, setTourRevision] = useState(0);
  const [welcome, setWelcome] = useState(true);
  const [outline, setOutline] = useState(false);
  const [colors, setColors] = useState(false);
  const [help, setHelp] = useState(false);
  const helpOpener = useRef<HTMLElement | null>(null);
  const aboutOpener = useRef<HTMLElement | null>(null);
  const colorsOpener = useRef<HTMLElement | null>(null);
  const guideOpener = useRef<HTMLElement | null>(null);
  const guideRoot = useRef<HTMLDivElement>(null);
  const guideSession = useRef<{
    restoreNavigation: () => void;
    restoreViewport: () => void;
  } | null>(null);
  const guideFrame = useRef<number | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const initialInspector = useRef(true);
  const initialSelection = useRef(selectedId);
  const restoredSelection = useRef<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const mainRef = useRef<HTMLDivElement>(null);
  const lastView = useRef(view);
  function openAbout(button: HTMLElement) {
    aboutOpener.current = button;
    setAbout(true);
  }
  function openColors(button: HTMLElement) {
    colorsOpener.current = button;
    setColors(true);
  }
  function openTour(button: HTMLElement | null) {
    if (!active) return;
    if (tour) {
      setTourRevision((revision) => revision + 1);
      moveTour(0);
      return;
    }
    if (guideFrame.current !== null) cancelAnimationFrame(guideFrame.current);
    guideOpener.current = button;
    guideSession.current = {
      restoreNavigation: preserveNavigation(),
      restoreViewport: captureGuideViewport(guideRoot.current),
    };
    initialInspector.current = inspectorOpen;
    initialSelection.current = selectedId;
    setInspectorOpen(true);
    previewNavigation('workspace');
    setTourStep(0);
    setTour(true);
  }
  function moveTour(next: number) {
    if (next === 5) {
      restoredSelection.current = initialSelection.current;
      guideSession.current?.restoreNavigation();
      setInspectorOpen(initialInspector.current);
    } else {
      const destinations = [
        'workspace',
        'decision-path',
        'decision-path',
        'authorities',
        'open-questions',
      ] as const;
      previewNavigation(
        destinations[next],
        next === 1 || next === 2
          ? 'cond_disclosure_adequacy'
          : next === 3
            ? 'authority_corwin'
            : undefined,
      );
      setInspectorOpen(true);
    }
    setTourStep(next);
  }
  function closeTour() {
    setTour(false);
    const session = guideSession.current;
    restoredSelection.current = initialSelection.current;
    session?.restoreNavigation();
    guideSession.current = null;
    setInspectorOpen(initialInspector.current);
    if (guideFrame.current !== null) cancelAnimationFrame(guideFrame.current);
    guideFrame.current = requestAnimationFrame(() => {
      guideFrame.current = null;
      if (!activeRef.current) return;
      session?.restoreViewport();
      focusGuideReturn(
        guideOpener.current,
        guideRoot.current?.querySelector('[data-guide-launch]') ?? null,
      );
    });
  }
  useEffect(() => {
    if (active) return;
    if (guideFrame.current !== null) cancelAnimationFrame(guideFrame.current);
    if (guideSession.current) {
      restoredSelection.current = initialSelection.current;
      guideSession.current.restoreNavigation();
      setInspectorOpen(initialInspector.current);
    }
    guideSession.current = null;
    setTour(false);
    setHelp(false);
    setAbout(false);
    setColors(false);
  }, [active]);
  useEffect(
    () => () => {
      if (guideFrame.current !== null) cancelAnimationFrame(guideFrame.current);
    },
    [],
  );
  useEffect(() => {
    if (view !== lastView.current) {
      mainRef.current?.focus({ preventScroll: true });
      lastView.current = view;
    }
  }, [view]);
  useEffect(() => {
    if (restoredSelection.current !== selectedId) setInspectorOpen(true);
    restoredSelection.current = null;
  }, [selectedId]);
  const views = {
    workspace: <Workspace outline={outline} onOutlineChange={setOutline} />,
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
    <div ref={guideRoot} className="fictional-workspace">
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
        <Sidebar openAbout={openAbout} openImport={openImport} openHome={openHome} />
        <div className="app-main">
          <Topbar
            active={active}
            openAbout={openAbout}
            openTour={openTour}
            openColors={openColors}
            openHelp={(button) => {
              helpOpener.current = button;
              setHelp(true);
            }}
          />
          <main id="main-content" tabIndex={-1}>
            <MatterHeader />
            <div
              className="workspace-welcome-slot"
              hidden={!welcome || view !== 'workspace' || tour}
            >
              <WorkspaceWelcome
                mode="demo"
                start={openTour}
                skip={() => {
                  setWelcome(false);
                  guideRoot.current
                    ?.querySelector<HTMLButtonElement>('[data-guide-launch]')
                    ?.focus();
                }}
              />
            </div>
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
      {about && <AboutDialog openerElement={aboutOpener.current} close={() => setAbout(false)} />}
      {tour && active && (
        <WorkspaceGuide
          key={tourRevision}
          steps={fictionalGuideSteps}
          step={tourStep}
          onStep={moveTour}
          close={closeTour}
          rootRef={guideRoot}
          boundary="Hypothetical data · attorney review required"
          modeLabel="Fictional example"
          paused={help || about || colors}
        />
      )}
      {colors && <ColorGuide openerElement={colorsOpener.current} close={() => setColors(false)} />}
      {help && (
        <WorkspaceHelp
          mode="demo"
          openerElement={helpOpener.current}
          close={() => setHelp(false)}
          onGuide={() => openTour(helpOpener.current)}
        />
      )}
    </div>
  );
}

import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpFromLine,
  CircleHelp,
  FileJson,
  FileSearch,
  FileText,
  FolderOpen,
  ListChecks,
  LockKeyhole,
  Network,
  PanelRightOpen,
  Route,
  Trash2,
  Cable,
  RefreshCw,
  X,
  Compass,
} from 'lucide-react';
import { EngineImportError, MAX_ENGINE_BYTES } from '../../engine';
import { EngineInspector } from './EngineInspector';
import { WorkspaceHelp, WorkspaceWelcome } from '../../components/WorkspaceOrientation';
import { WorkspaceGuide } from '../../components/WorkspaceGuide';
import { importedGuideSteps } from '../../components/attorney-guide';
import { captureGuideViewport, focusGuideReturn } from '../../components/guide-context';
import {
  createInspectionHistory,
  nextInspectionLocation,
  backInspectionLocation,
  replaceInspectionLocation,
  defaultSourceFilters,
  type InspectionLocation,
  type InspectionHistory,
} from './inspection-state';
import {
  DecisionPath,
  EngineSynthesis,
  MissingRecords,
  ReasoningWorkspace,
  SourceLibrary,
  StateTag,
  type EngineView,
  type Selection,
} from './EngineViews';
import { SnapshotTransportError } from './snapshot-transport';
import {
  createEngineInspectionProvider,
  createInspectionRequest,
  isCompatibleInspectionResult,
  InspectionBoundaryError,
  type InspectionResult,
} from '../../providers/engine-inspection';
import { initialRequestState, inspectionRequestReducer } from './request-state';
import './engine-import.css';

const views = [
  { name: 'Workspace', icon: Network },
  { name: 'Decision Path', icon: Route },
  { name: 'Source Library', icon: FileSearch },
  { name: 'Missing Records', icon: ListChecks },
  { name: 'Engine Synthesis', icon: FileJson },
] as const;
const initialLocation = (): InspectionLocation => ({
  view: 'Workspace',
  selection: null,
  filters: defaultSourceFilters(),
  layout: 'graph',
  inspectorSection: 'overview',
});

export function EngineImportApp({
  active,
  acquisition = 'file',
  connectedAvailable = false,
  returnToDemo,
  returnHome,
}: {
  active: boolean;
  acquisition?: 'file' | 'connected';
  connectedAvailable?: boolean;
  returnToDemo: () => void;
  returnHome: () => void;
}) {
  const [requestState, dispatchRequest] = useReducer(inspectionRequestReducer, initialRequestState);
  const provider = useMemo(
    () => createEngineInspectionProvider(connectedAvailable),
    [connectedAvailable],
  );
  const loaded = useMemo(
    () =>
      requestState.accepted
        ? { ...requestState.accepted.acquired, generation: requestState.accepted.requestId }
        : null,
    [requestState.accepted],
  );
  const [inspection, setInspection] = useState(() => createInspectionHistory(initialLocation()));
  const { view, selection, filters, layout, inspectorSection = 'overview' } = inspection.current;
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const busy =
    requestState.phase === 'loading'
      ? requestState.source === 'manual-import'
        ? 'file'
        : 'service'
      : null;
  const connectionState =
    requestState.source === 'connected-stored-snapshot'
      ? ['error', 'rejected', 'timeout'].includes(requestState.phase)
        ? 'error'
        : requestState.phase === 'cancelled'
          ? 'cancelled'
          : requestState.phase === 'accepted'
            ? 'loaded'
            : 'idle'
      : loaded?.origin === 'local-service'
        ? 'loaded'
        : 'idle';
  const pending = useRef<AbortController | null>(null);
  const loadButton = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState('');
  const [errorSource, setErrorSource] = useState<'file' | 'service'>('file');
  const [announcement, setAnnouncement] = useState('');
  const [help, setHelp] = useState(false);
  const helpOpener = useRef<HTMLElement | null>(null);
  const request = useRef(0);
  const main = useRef<HTMLElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previousActive = useRef(false);
  const inspectorOpener = useRef<HTMLElement | null>(null);
  const guideRoot = useRef<HTMLDivElement>(null);
  const [tour, setTour] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [tourRevision, setTourRevision] = useState(0);
  const [welcome, setWelcome] = useState(true);
  const [readerOpen, setReaderOpen] = useState(false);
  const guideFrame = useRef<number | null>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const guideSession = useRef<{
    inspection: InspectionHistory;
    inspectorOpen: boolean;
    inspectorOpener: HTMLElement | null;
    opener: HTMLElement | null;
    restoreViewport: () => void;
    nodeId: string;
    proposition: Selection | null;
  } | null>(null);
  const tourHasProposition = Boolean(guideSession.current?.proposition);
  const steps = useMemo(() => importedGuideSteps(tourHasProposition), [tourHasProposition]);

  function moveGuide(next: number) {
    const session = guideSession.current;
    if (!session || !loaded) return;
    if (next === 5) {
      setInspection(session.inspection);
      setInspectorOpen(session.inspectorOpen);
    } else {
      const destination: EngineView[] = [
        'Workspace',
        'Decision Path',
        'Decision Path',
        'Source Library',
        'Missing Records',
      ];
      setInspection((current) =>
        replaceInspectionLocation(current, {
          ...current.current,
          view: destination[next],
          selection:
            next === 3 && session.proposition
              ? session.proposition
              : { kind: 'node', id: session.nodeId },
          inspectorSection: 'overview',
          ...(next === 3 ? { filters: defaultSourceFilters() } : {}),
        }),
      );
      setInspectorOpen(true);
    }
    setTourStep(next);
  }
  function startGuide(opener: HTMLElement | null) {
    if (!loaded || !active || busy) return;
    if (tour) {
      setTourRevision((revision) => revision + 1);
      moveGuide(0);
      return;
    }
    if (guideFrame.current !== null) cancelAnimationFrame(guideFrame.current);
    const nodeId =
      selection?.kind === 'node'
        ? selection.id
        : (selection?.origin?.nodeId ?? loaded.snapshot.raw.decision_path.critical_node);
    const mention =
      loaded.snapshot.mentions.find(
        (item) => item.nodeId === nodeId && item.category === 'candidate-legal-source',
      ) ?? loaded.snapshot.mentions.find((item) => item.nodeId === nodeId);
    const first = loaded.snapshot.propositions[0];
    const proposition: Selection | null =
      selection?.kind === 'proposition'
        ? selection
        : mention
          ? {
              kind: 'proposition',
              id: mention.propositionId,
              origin: { nodeId: mention.nodeId, mentionId: mention.id },
            }
          : first
            ? { kind: 'proposition', id: first.qualifiedId }
            : null;
    guideSession.current = {
      inspection,
      inspectorOpen,
      inspectorOpener: inspectorOpener.current,
      opener,
      restoreViewport: captureGuideViewport(guideRoot.current),
      nodeId,
      proposition,
    };
    moveGuide(0);
    setTour(true);
  }
  function endGuide(restore = true, returnFocus = true) {
    const session = guideSession.current;
    guideSession.current = null;
    setTour(false);
    if (guideFrame.current !== null) cancelAnimationFrame(guideFrame.current);
    if (!session || !restore) return;
    setInspection(session.inspection);
    setInspectorOpen(session.inspectorOpen);
    inspectorOpener.current = session.inspectorOpener;
    if (returnFocus)
      guideFrame.current = requestAnimationFrame(() => {
        guideFrame.current = null;
        if (!activeRef.current) return;
        session.restoreViewport();
        focusGuideReturn(
          session.opener,
          guideRoot.current?.querySelector('[data-guide-launch]') ?? null,
        );
      });
  }
  useEffect(() => {
    if (active && !previousActive.current) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    if (!active && previousActive.current) {
      endGuide(true, false);
      setHelp(false);
      request.current += 1;
      pending.current?.abort();
      pending.current = null;
      dispatchRequest({ type: 'invalidate', requestId: request.current });
    }
    previousActive.current = active;
  }, [active]);
  useEffect(
    () => () => {
      if (guideFrame.current !== null) cancelAnimationFrame(guideFrame.current);
      request.current += 1;
      pending.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (!loaded || loaded.generation !== request.current) return;
    // Focus after the accepted workspace commits and the old reader cleans up.
    // A frame scheduled by the file read can run before React unmounts that modal.
    if (!document.querySelector('dialog[open]')) {
      main.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [loaded]);

  function invalidate(clear = false, notify = true) {
    request.current += 1;
    pending.current?.abort();
    pending.current = null;
    if (notify) dispatchRequest({ type: 'invalidate', requestId: request.current, clear });
  }
  function accept(result: InspectionResult) {
    endGuide(false);
    dispatchRequest({ type: 'accept', requestId: result.requestId, result });
    const acquired = result.acquired;
    setInspection(
      createInspectionHistory({
        ...initialLocation(),
        selection: { kind: 'node', id: acquired.snapshot.raw.decision_path.critical_node },
      }),
    );
    inspectorOpener.current = null;
    setInspectorOpen(true);
    setAnnouncement(
      `${acquired.origin === 'local-service' ? 'Received' : 'Imported'} ${acquired.snapshot.nodes.length} unresolved conditions and ${acquired.snapshot.propositions.length} propositions. Original source verification remains outstanding.`,
    );
  }
  async function acquire(file?: File) {
    if (!file && !connectedAvailable) return;
    invalidate(false, false);
    const generation = request.current;
    const controller = new AbortController();
    pending.current = controller;
    setError('');
    dispatchRequest({
      type: 'start',
      requestId: generation,
      source: file ? 'manual-import' : 'connected-stored-snapshot',
    });
    setErrorSource(file ? 'file' : 'service');
    try {
      const result = await provider.acquire(
        createInspectionRequest(
          generation,
          file ? { kind: 'manual-import', file } : { kind: 'connected-stored-snapshot' },
        ),
        controller.signal,
      );
      if (generation !== request.current || controller.signal.aborted) return;
      // Validate before resetting history, closing a reader, moving focus or announcing success.
      if (
        !isCompatibleInspectionResult(
          result,
          generation,
          file ? 'manual-import' : 'connected-stored-snapshot',
        )
      ) {
        throw new InspectionBoundaryError();
      }
      accept(result);
    } catch (reason) {
      if (generation !== request.current || controller.signal.aborted) return;
      const explanation =
        reason instanceof InspectionBoundaryError
          ? reason.message
          : file
            ? file.size > MAX_ENGINE_BYTES
              ? 'This file exceeds the 2 MiB limit.'
              : !file.name.toLowerCase().endsWith('.json')
                ? 'Choose a file with a .json extension.'
                : reason instanceof EngineImportError
                  ? reason.message
                  : 'The file could not be read. Choose a readable JSON file and try again.'
            : reason instanceof SnapshotTransportError
              ? reason.message
              : 'The local snapshot could not be loaded. Check the service and try again.';
      const phase =
        reason instanceof SnapshotTransportError && reason.code === 'timeout'
          ? 'timeout'
          : reason instanceof InspectionBoundaryError ||
              reason instanceof EngineImportError ||
              (reason instanceof SnapshotTransportError &&
                ['size', 'encoding', 'json', 'schema', 'integrity', 'response'].includes(
                  reason.code,
                ))
            ? 'rejected'
            : 'error';
      dispatchRequest({ type: 'fail', requestId: generation, phase });
      setError(
        `${explanation} ${loaded ? 'Your previous valid result and selection are unchanged.' : 'No result has been imported.'}`,
      );
    } finally {
      if (generation === request.current) {
        pending.current = null;
      }
    }
  }
  function importFile(file: File | undefined) {
    if (file) void acquire(file);
  }
  function cancel() {
    const wasService = busy === 'service';
    invalidate();
    setError('');
    setAnnouncement('Loading cancelled. The existing workspace is unchanged.');
    requestAnimationFrame(() => (wasService ? loadButton.current : fileInput.current)?.focus());
  }
  function leave() {
    invalidate();
    returnToDemo();
  }
  function home() {
    invalidate();
    returnHome();
  }
  function clear() {
    endGuide(false);
    invalidate(true);
    setInspection(createInspectionHistory(initialLocation()));
    inspectorOpener.current = null;
    setError('');
    setAnnouncement('Imported result cleared from this workspace.');
    if (fileInput.current) fileInput.current.value = '';
    main.current?.focus({ preventScroll: true });
  }
  function select(next: Selection, opener: HTMLElement) {
    if (!opener.closest('.engine-inspector')) inspectorOpener.current = opener;
    setInspection((current) =>
      nextInspectionLocation(current, {
        ...current.current,
        selection: next,
        inspectorSection: 'overview',
      }),
    );
    setInspectorOpen(true);
    focusInspector();
    setAnnouncement(
      `Selected ${next.kind === 'node' ? loaded?.snapshot.nodesById[next.id].title : loaded?.snapshot.propositionsById[next.id].shortId}. Inspector updated.`,
    );
  }
  function focusInspector() {
    requestAnimationFrame(() => {
      const inspector = main.current?.querySelector<HTMLElement>('.engine-inspector');
      inspector?.focus({ preventScroll: true });
      if (window.matchMedia('(max-width: 1120px), (max-height: 700px)').matches) {
        inspector?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
  }
  function navigate(next: EngineView) {
    setInspection((current) => nextInspectionLocation(current, { ...current.current, view: next }));
    main.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function closeInspector() {
    setInspectorOpen(false);
    requestAnimationFrame(() => {
      const testId = selection
        ? `engine-${selection.kind === 'node' ? 'node' : 'proposition'}-${selection.id}`
        : '';
      const selectedControl = Array.from(
        main.current?.querySelectorAll<HTMLElement>('[data-testid]') ?? [],
      ).find(
        (element) => element.dataset.testid === testId && !element.closest('.engine-inspector'),
      );
      const opener = inspectorOpener.current?.isConnected
        ? inspectorOpener.current
        : selectedControl;
      if (opener?.isConnected && !opener.closest('.engine-inspector')) {
        opener.focus({ preventScroll: true });
        const before = opener.getBoundingClientRect();
        if (
          window.matchMedia('(max-width: 1120px), (max-height: 700px)').matches ||
          before.top < 0 ||
          before.bottom > innerHeight
        ) {
          opener.scrollIntoView({ block: 'center', behavior: 'instant' });
          // A nearest-edge scroll can leave the focus ring underneath sticky canvas UI.
          const toolbar = main.current?.querySelector<HTMLElement>('.engine-canvas-status');
          const clearance = (toolbar?.getBoundingClientRect().height ?? 0) + 14;
          const bounds = opener.getBoundingClientRect();
          if (bounds.top < clearance)
            window.scrollBy({ top: bounds.top - clearance, behavior: 'instant' });
        }
      } else {
        main.current?.focus({ preventScroll: true });
        main.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
  }
  function back() {
    setInspection(backInspectionLocation);
    setInspectorOpen(true);
    focusInspector();
  }
  const props = loaded && selection ? { snapshot: loaded.snapshot, selection, select } : null;
  const selectedPosition =
    loaded && selection?.kind === 'node'
      ? loaded.snapshot.execution.ordered_node_ids.indexOf(selection.id) + 1
      : null;
  const connectedResult = loaded?.origin === 'local-service';
  const connectedMode =
    connectedResult || (!loaded && acquisition === 'connected' && connectedAvailable);
  const connectedTools = connectedAvailable && (acquisition === 'connected' || connectedResult);
  return (
    <div
      ref={guideRoot}
      className="engine-app"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && tour && !help && !readerOpen) {
          event.preventDefault();
          event.stopPropagation();
          endGuide();
          return;
        }
        if (event.key === 'Escape' && !help && inspectorOpen && loaded) {
          closeInspector();
        }
      }}
    >
      <a
        className="skip-link"
        href="#engine-main"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to imported workspace
      </a>
      <aside className="engine-rail">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32">
              <path d="M4 26 16 5l12 21M9 19h14" />
            </svg>
          </span>
          <span>
            AUCTIS<small>THE REASONING WORKSPACE</small>
          </span>
        </div>
        <span className="engine-eyebrow">RESEARCH WORKSPACE</span>
        <div className="engine-mode">
          <FileJson size={20} />
          <div>
            <strong>
              {connectedMode ? 'Connected snapshot (local)' : 'Imported Python Result'}
            </strong>
            <small>
              {connectedMode ? 'Connected stored snapshot' : 'Manual import'} · read-only
            </small>
          </div>
        </div>
        <nav aria-label="Imported result navigation">
          {views.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => navigate(name)}
              disabled={!loaded}
              aria-current={view === name ? 'page' : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              {name}
              {loaded && name === 'Missing Records' && (
                <span>{loaded.snapshot.missingRecords.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="engine-rail-bottom">
          <button className="engine-demo-return" onClick={home}>
            <FolderOpen size={16} /> Choose workspace
          </button>
          <div className="engine-privacy">
            <LockKeyhole size={18} />
            <strong>{connectedMode ? 'Local service · this computer' : 'Your browser only'}</strong>
            <p>
              {connectedMode
                ? 'The service returns stored output on request. No live reasoning or upload. Refresh clears the browser copy.'
                : 'No upload or live connection. Imported data stays in this session. Refresh clears it.'}
            </p>
          </div>
          <button className="engine-demo-return" onClick={leave}>
            <ArrowLeft size={16} />
            Fictional Demo
          </button>
          {loaded && (
            <small>
              Returning to the demo retains this import in memory. Use Clear import to remove it.
            </small>
          )}
        </div>
      </aside>
      <div className="engine-main-shell">
        <header className="engine-topbar">
          <div>
            <span className="engine-live-dot" aria-hidden="true" />
            <span>{connectedMode ? 'CONNECTED SNAPSHOT · LOCAL' : 'LOCAL SNAPSHOT'}</span>{' '}
            <span className="engine-topbar-divider">/</span> {view}
          </div>
          <div className="engine-import-actions">
            {loaded && (
              <button
                className="engine-button"
                data-guide-launch
                onClick={(event) => startGuide(event.currentTarget)}
                disabled={Boolean(busy)}
              >
                <Compass size={16} aria-hidden="true" /> Tour
              </button>
            )}
            <button
              className="engine-button"
              onClick={(event) => {
                helpOpener.current = event.currentTarget;
                setHelp(true);
              }}
            >
              <CircleHelp size={16} /> Help
            </button>
            <label className="engine-button engine-file-control">
              <ArrowUpFromLine size={16} />
              {loaded ? 'Replace JSON' : 'Choose JSON'}
              <input
                ref={fileInput}
                type="file"
                accept=".json,application/json"
                aria-label="Choose Python JSON file"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  void importFile(file);
                }}
              />
            </label>
            {loaded && (
              <button className="engine-button" onClick={clear}>
                <Trash2 size={15} />
                Clear import
              </button>
            )}
          </div>
        </header>
        <main id="engine-main" ref={main} tabIndex={-1} aria-label={view}>
          {connectedTools && (
            <section className="engine-connection" aria-label="Local snapshot connection">
              <div className="engine-connection-copy">
                <span className="engine-eyebrow">
                  <Cable size={15} aria-hidden="true" /> LOCAL SNAPSHOT SERVICE
                </span>
                <strong>
                  {busy === 'service'
                    ? 'Requesting stored output…'
                    : connectionState === 'error'
                      ? requestState.phase === 'rejected'
                        ? 'Output rejected · workspace preserved'
                        : requestState.phase === 'timeout'
                          ? 'Request timed out'
                          : 'Request unsuccessful'
                      : connectionState === 'cancelled'
                        ? 'Request cancelled'
                        : connectedResult && connectionState === 'loaded'
                          ? 'Snapshot received · read-only'
                          : 'Ready to request a snapshot'}
                </strong>
                <p>
                  {busy === 'service'
                    ? 'Receiving and checking structure and internal references. Your existing workspace stays available.'
                    : 'A local request retrieves existing output. It does not run Python reasoning or verify sources.'}
                </p>
                {loaded && (
                  <small>
                    Showing: {connectedResult ? 'local service snapshot' : 'manually imported file'}
                    . Refresh clears this browser copy.
                  </small>
                )}
              </div>
              <button
                ref={loadButton}
                className="engine-button"
                aria-disabled={busy === 'service'}
                onClick={() => {
                  if (busy !== 'service') void acquire();
                }}
              >
                <RefreshCw size={16} aria-hidden="true" />
                {connectionState === 'error'
                  ? 'Retry local request'
                  : connectedResult
                    ? 'Reload local snapshot'
                    : 'Load from local service'}
              </button>
            </section>
          )}
          {busy && (
            <div className="engine-status engine-loading">
              <span role="status">
                {busy === 'service'
                  ? 'Loading the local snapshot…'
                  : 'Reading and validating the local file…'}
              </span>
              <button className="engine-button" onClick={cancel}>
                <X size={15} aria-hidden="true" /> Cancel loading
              </button>
            </div>
          )}
          {error && (
            <div className="engine-import-error" role="alert">
              <strong>
                {errorSource === 'service' ? 'Local snapshot unavailable' : 'Import unsuccessful'}
              </strong>
              <p>{error}</p>
            </div>
          )}
          {!loaded && (
            <section className="engine-entry">
              <div className="engine-entry-emblem">
                <FolderOpen size={36} strokeWidth={1.3} />
              </div>
              <span className="engine-eyebrow">AUCTIS · RESEARCH OUTPUT INSPECTION</span>
              <h1>
                Make the reasoning
                <br />
                inspectable.
              </h1>
              <p>
                {connectedMode
                  ? 'Use Load from local service above to request the stored result, or choose a JSON file below. Both paths preserve the supplied reasoning and source text.'
                  : 'Open a supported saved Python result to explore its conditions, legal propositions and supplied source passages.'}
              </p>
              <button
                className="engine-button engine-primary"
                onClick={() => fileInput.current?.click()}
              >
                <ArrowUpFromLine size={17} />
                Choose Python JSON file
              </button>
              <small>JSON · up to 2 MiB · supported Corwin snapshot</small>
              <div className="engine-entry-facts">
                <div>
                  <Network size={20} />
                  <strong>Follow the conditions</strong>
                  <p>Inspect the dependencies behind an unresolved determination.</p>
                </div>
                <div>
                  <FileSearch size={20} />
                  <strong>Trace each proposition</strong>
                  <p>Keep attribution, excerpts and review warnings together.</p>
                </div>
                <div>
                  <LockKeyhole size={20} />
                  <strong>Keep it local</strong>
                  <p>No upload, automatic saving, live engine or client evidence.</p>
                </div>
              </div>
              <div className="engine-notice">
                Import validates structure and internal references. It does not authenticate sources
                or establish legal conclusions. The fictional demo remains separate.
              </div>
            </section>
          )}
          {loaded && props && (
            <>
              <div className="engine-heading">
                <div className="engine-heading-title">
                  <h1>{loaded.snapshot.raw.decision_path.title}</h1>
                  <StateTag>Result: unresolved</StateTag>
                </div>
                <p className="engine-research-question" data-guide="question">
                  {loaded.snapshot.question}
                </p>
                <div className="engine-heading-meta">
                  <span>{loaded.snapshot.raw.decision_path.jurisdiction}</span>
                  <span>Engine-generated · read-only</span>
                  <span>Attorney review required</span>
                  <span>Law-as-of: not supplied</span>
                </div>
                <div className="engine-trust-line">
                  <StateTag>Matter evidence: none supplied</StateTag>
                  <StateTag>Legal support: unreviewed</StateTag>
                  <span>Source authenticity unverified</span>
                </div>
              </div>
              <div hidden={!welcome || view !== 'Workspace' || tour}>
                <WorkspaceWelcome
                  mode="imported"
                  start={startGuide}
                  skip={() => {
                    setWelcome(false);
                    guideRoot.current
                      ?.querySelector<HTMLButtonElement>('[data-guide-launch]')
                      ?.focus();
                  }}
                />
              </div>
              <nav className="engine-snapshot-index" aria-label="Snapshot contents">
                <button onClick={() => navigate('Decision Path')}>
                  <Route size={16} aria-hidden="true" />
                  <strong>{loaded.snapshot.nodes.length}</strong>
                  <span>conditions</span>
                </button>
                <button onClick={() => navigate('Source Library')}>
                  <FileSearch size={16} aria-hidden="true" />
                  <strong>{loaded.snapshot.propositions.length}</strong>
                  <span>propositions</span>
                </button>
                <button onClick={() => navigate('Missing Records')}>
                  <ListChecks size={16} aria-hidden="true" />
                  <strong>{loaded.snapshot.missingRecords.length}</strong>
                  <span>missing records</span>
                </button>
                <span className="engine-document-count">
                  <FileText size={16} aria-hidden="true" />
                  <strong>{loaded.snapshot.raw.matter_evidence.length}</strong>
                  matter documents
                </span>
              </nav>
              <div className={`engine-analysis ${!inspectorOpen ? 'engine-inspector-closed' : ''}`}>
                <div className="engine-canvas">
                  <div className="engine-canvas-status">
                    <button
                      className="engine-icon-button"
                      onClick={back}
                      disabled={!inspection.history.length}
                      aria-label="Back through workspace history"
                      title="Restore the previous view, filters and inspection"
                    >
                      <ArrowLeft size={16} />
                    </button>
                    <span className="engine-orientation" data-testid="engine-selection-trail">
                      <span>{view}</span>
                      <span aria-hidden="true">/</span>
                      <strong>
                        {selectedPosition
                          ? `Condition ${String(selectedPosition).padStart(2, '0')} of ${loaded.snapshot.nodes.length}`
                          : loaded.snapshot.propositionsById[selection!.id]?.shortId}
                      </strong>
                    </span>
                    <button
                      className="engine-text-button"
                      onClick={(event) => {
                        if (inspectorOpen) closeInspector();
                        else {
                          inspectorOpener.current = event.currentTarget;
                          setInspectorOpen(true);
                          focusInspector();
                        }
                      }}
                      aria-expanded={inspectorOpen}
                    >
                      <PanelRightOpen size={15} />
                      {inspectorOpen ? 'Hide inspector' : 'Show inspector'}
                    </button>
                  </div>
                  {view === 'Workspace' && (
                    <ReasoningWorkspace
                      {...props}
                      layout={layout}
                      setLayout={(next) =>
                        setInspection((current) =>
                          replaceInspectionLocation(current, { ...current.current, layout: next }),
                        )
                      }
                    />
                  )}
                  {view === 'Decision Path' && <DecisionPath {...props} />}
                  {view === 'Source Library' && (
                    <SourceLibrary
                      {...props}
                      filters={filters}
                      setFilters={(next) =>
                        setInspection((current) =>
                          replaceInspectionLocation(current, { ...current.current, filters: next }),
                        )
                      }
                    />
                  )}
                  {view === 'Missing Records' && <MissingRecords {...props} />}
                  {view === 'Engine Synthesis' && <EngineSynthesis {...props} />}
                  <details className="engine-details engine-import-info">
                    <summary>
                      <CircleHelp size={15} />
                      Import & review limitations
                    </summary>
                    <dl className="engine-metadata">
                      <dt>{connectedResult ? 'Acquisition' : 'Local filename'}</dt>
                      <dd>{loaded.name}</dd>
                      <dt>{connectedResult ? 'Received size' : 'File size'}</dt>
                      <dd>{loaded.bytes.toLocaleString()} bytes</dd>
                      <dt>Received at (frontend clock)</dt>
                      <dd>{new Date(loaded.receivedAt).toLocaleString()}</dd>
                      <dt>Transport</dt>
                      <dd>
                        {connectedResult
                          ? 'Local HTTP service · stored output · no reasoning execution'
                          : 'Manual file import · browser memory'}
                      </dd>
                      <dt>Backend version / reviewer</dt>
                      <dd>Not supplied</dd>
                      <dt>Engine-reported confidence</dt>
                      <dd>{loaded.snapshot.sections.Confidence.split('\n')[0]}</dd>
                    </dl>
                    {loaded.snapshot.warnings.map((warning) => (
                      <p key={warning}>{warning}</p>
                    ))}
                    <p>
                      Scenario recomputation, document ingestion, verification, export and live
                      engine requests are unavailable in this imported mode.
                    </p>
                    <p>
                      Applicable law/date and statutory review not supplied—qualified counsel review
                      required.
                    </p>
                  </details>
                </div>
                {inspectorOpen && (
                  <EngineInspector
                    key={loaded.generation}
                    {...props}
                    canBack={inspection.history.length > 0}
                    back={back}
                    section={inspectorSection}
                    setSection={(next) =>
                      setInspection((current) =>
                        replaceInspectionLocation(current, {
                          ...current.current,
                          inspectorSection: next,
                        }),
                      )
                    }
                    close={closeInspector}
                    showRecords={() => navigate('Missing Records')}
                    onReaderChange={setReaderOpen}
                  />
                )}
              </div>
            </>
          )}
        </main>
        <footer className="engine-footer">
          <span>
            <LockKeyhole size={12} />
            {connectedResult ? 'Connected snapshot · local · read-only' : 'Local read-only import'}
          </span>
          <span>
            Original sources unverified ·{' '}
            {connectedMode ? 'no live Python reasoning' : 'no live Python connection'}
          </span>
        </footer>
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
      {help && (
        <WorkspaceHelp
          mode="imported"
          connected={Boolean(connectedMode)}
          openerElement={helpOpener.current}
          snapshotPresent={Boolean(loaded)}
          close={() => setHelp(false)}
          onGuide={loaded && !busy ? () => startGuide(helpOpener.current) : undefined}
        />
      )}
      {tour && active && loaded && (
        <WorkspaceGuide
          key={tourRevision}
          steps={steps}
          step={tourStep}
          onStep={moveGuide}
          close={() => endGuide()}
          rootRef={guideRoot}
          modeLabel={connectedMode ? 'Connected stored snapshot' : 'Saved Python result'}
          boundary="Read-only output · source authenticity unverified"
          paused={help || readerOpen || Boolean(busy)}
        />
      )}
    </div>
  );
}

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { WorkspaceProvider } from '../src/state/WorkspaceProvider';
import { EngineImportApp } from '../src/features/engine-import/EngineImportApp';
import { parseEngineResult } from '../src/engine';
import { SNAPSHOT_ADAPTER_ID } from '../src/engine/snapshot-adapter';
import {
  INSPECTION_RESULT_VERSION,
  type InspectionRequest,
  type InspectionResult,
} from '../src/providers/engine-inspection';
import { neutralSnapshotFixture } from './fixtures/neutral-snapshot';

const { acquire } = vi.hoisted(() => ({ acquire: vi.fn() }));
vi.mock('../src/providers/engine-inspection', async (original) => ({
  ...(await original<typeof import('../src/providers/engine-inspection')>()),
  createEngineInspectionProvider: () => ({
    capabilities: { manualImport: true, connectedStoredSnapshot: false, liveEngine: false },
    acquire,
  }),
}));
const restore: Array<() => void> = [];
const frames = new Set<number>();
function method(target: object, name: string, value: unknown) {
  const previous = Object.getOwnPropertyDescriptor(target, name);
  Object.defineProperty(target, name, { configurable: true, value });
  restore.push(() =>
    previous ? Object.defineProperty(target, name, previous) : Reflect.deleteProperty(target, name),
  );
}
function result(requestId: number, question?: string): InspectionResult {
  const raw = neutralSnapshotFixture();
  if (question) raw.question = question;
  return Object.freeze({
    version: INSPECTION_RESULT_VERSION,
    requestId,
    adapterId: SNAPSHOT_ADAPTER_ID,
    backendSchemaVersion: null,
    execution: 'not-executed',
    acquired: Object.freeze({
      snapshot: parseEngineResult(raw),
      origin: 'local-file',
      name: 'invented.json',
      bytes: 100,
      receivedAt: '2026-12-08T00:00:00Z',
    }),
  });
}
beforeEach(() => {
  acquire.mockReset();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  const schedule = window.requestAnimationFrame.bind(window);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = schedule((time) => {
      frames.delete(id);
      callback(time);
    });
    frames.add(id);
    return id;
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  method(HTMLElement.prototype, 'scrollTo', function (this: HTMLElement, options: ScrollToOptions) {
    this.scrollTop = options.top ?? this.scrollTop;
    this.scrollLeft = options.left ?? this.scrollLeft;
  });
  method(HTMLElement.prototype, 'scrollIntoView', () => {});
  method(HTMLDialogElement.prototype, 'showModal', function (this: HTMLDialogElement) {
    this.open = true;
  });
  method(HTMLDialogElement.prototype, 'close', function (this: HTMLDialogElement) {
    this.open = false;
  });
});
afterEach(() => {
  cleanup();
  for (const id of frames) window.cancelAnimationFrame(id);
  frames.clear();
  restore
    .splice(0)
    .reverse()
    .forEach((fn) => fn());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
const guide = () => screen.getByRole('dialog', { name: 'Workspace tour' });
function choose() {
  fireEvent.change(screen.getByLabelText('Choose Python JSON file'), {
    target: { files: [new File(['{}'], 'invented.json', { type: 'application/json' })] },
  });
}
async function loadedHarness() {
  let accepted!: InspectionResult;
  acquire.mockImplementationOnce(async (request: InspectionRequest) => {
    accepted = result(request.requestId);
    return accepted;
  });
  const rendered = render(<EngineImportApp active returnToDemo={vi.fn()} returnHome={vi.fn()} />);
  choose();
  await screen.findByRole('button', { name: 'Clear import' });
  await settle();
  return { rendered, accepted };
}
async function readingContext() {
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Imported result navigation' })).getByRole(
      'button',
      { name: 'Source Library' },
    ),
  );
  fireEvent.change(screen.getByLabelText('Search imported propositions'), {
    target: { value: 'Invented proposition 4.' },
  });
  fireEvent.click(screen.getByTestId('engine-proposition-fictional-source-a:p4'));
  fireEvent.click(
    within(screen.getByLabelText('Selected reasoning inspector')).getByRole('button', {
      name: 'Supplied passages',
    }),
  );
  await settle();
  screen.getByLabelText('Inspector details').scrollTop = 213;
}
function assertReadingContext() {
  expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Source Library');
  expect(screen.getByLabelText('Search imported propositions')).toHaveValue(
    'Invented proposition 4.',
  );
  expect(screen.getByLabelText('Selected reasoning inspector')).toHaveAttribute(
    'data-entity-id',
    'fictional-source-a:p4',
  );
  expect(
    within(screen.getByLabelText('Selected reasoning inspector')).getByRole('button', {
      name: 'Supplied passages',
    }),
  ).toHaveAttribute('aria-current', 'location');
}
async function advance(count: number) {
  for (let index = 0; index < count; index++) {
    fireEvent.click(within(guide()).getByRole('button', { name: 'Next' }));
    await settle();
  }
}
async function demo() {
  render(
    <WorkspaceProvider>
      <App />
    </WorkspaceProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Explore fictional example' }));
  await settle();
}

describe('attorney guide owner lifecycle with invented structural data', () => {
  it('restores imported filters, section, history and panel position without mutating the accepted raw result', async () => {
    const { accepted } = await loadedHarness();
    await readingContext();
    const before = JSON.stringify(accepted.acquired.snapshot.raw);
    const opener = screen.getByRole('button', { name: 'Tour' });
    fireEvent.click(opener);
    await settle();
    await advance(5);
    assertReadingContext();
    fireEvent.click(within(guide()).getByRole('button', { name: 'Finish tour' }));
    await settle();
    assertReadingContext();
    expect(screen.getByLabelText('Inspector details').scrollTop).toBe(213);
    expect(opener).toHaveFocus();
    expect(JSON.stringify(accepted.acquired.snapshot.raw)).toBe(before);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Back through inspection history' }));
    expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Source Library');
    expect(screen.getByLabelText('Selected reasoning inspector')).toHaveAttribute(
      'data-entity-id',
      'scope-check',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back through inspection history' }));
    expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Workspace');
  });

  it('retains the accepted guide checkpoint after a rejected replacement and a reader round trip', async () => {
    const { accepted } = await loadedHarness();
    await readingContext();
    const before = JSON.stringify(accepted.acquired.snapshot.raw);
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    await settle();
    await advance(3);
    let complete!: (value: InspectionResult) => void;
    let requestId = 0;
    acquire.mockImplementationOnce(
      (request: InspectionRequest) =>
        new Promise<InspectionResult>((resolve) => {
          requestId = request.requestId;
          complete = resolve;
        }),
    );
    choose();
    fireEvent.click(screen.getByRole('button', { name: 'Expand source reader' }));
    const reader = screen.getByRole('dialog', { name: 'Supplied source passages' });
    await settle();
    expect(screen.queryByRole('dialog', { name: 'Workspace tour' })).toBeNull();
    await act(async () =>
      complete({ ...result(requestId), version: 'invalid' } as unknown as InspectionResult),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('previous valid result');
    expect(screen.getByRole('dialog', { name: 'Supplied source passages' })).toBe(reader);
    fireEvent.click(within(reader).getByRole('button', { name: 'Close source reader' }));
    await settle();
    expect(guide()).toHaveTextContent('4 OF 6');
    fireEvent.click(within(guide()).getByRole('button', { name: 'Skip guide' }));
    await settle();
    assertReadingContext();
    expect(JSON.stringify(accepted.acquired.snapshot.raw)).toBe(before);
  });

  it('discards an old checkpoint on accepted replacement and cannot restore it afterward', async () => {
    await loadedHarness();
    await readingContext();
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    await settle();
    await advance(3);
    let complete!: (value: InspectionResult) => void;
    let requestId = 0;
    acquire.mockImplementationOnce(
      (request: InspectionRequest) =>
        new Promise<InspectionResult>((resolve) => {
          requestId = request.requestId;
          complete = resolve;
        }),
    );
    choose();
    fireEvent.click(screen.getByRole('button', { name: 'Expand source reader' }));
    await settle();
    await act(async () => complete(result(requestId, 'A different invented question.')));
    await settle();
    expect(screen.queryByRole('dialog', { name: 'Workspace tour' })).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Supplied source passages' })).toBeNull();
    expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Workspace');
    expect(screen.getByText('A different invented question.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back through inspection history' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    await settle();
    fireEvent.click(within(guide()).getByRole('button', { name: 'Skip guide' }));
    await settle();
    expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Workspace');
    expect(screen.getByRole('button', { name: 'Back through inspection history' })).toBeDisabled();
  });

  it('ends an imported tour when the mode deactivates, preserving its original reading context on return', async () => {
    const { rendered } = await loadedHarness();
    await readingContext();
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    await settle();
    await advance(2);
    rendered.rerender(
      <EngineImportApp active={false} returnToDemo={vi.fn()} returnHome={vi.fn()} />,
    );
    await settle();
    expect(screen.queryByRole('dialog', { name: 'Workspace tour' })).toBeNull();
    rendered.rerender(<EngineImportApp active returnToDemo={vi.fn()} returnHome={vi.fn()} />);
    await settle();
    assertReadingContext();
  });

  it('Replay guide from imported Help restarts a paused active tour at its first step', async () => {
    await loadedHarness();
    await readingContext();
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    await settle();
    await advance(2);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Replay guide' }));
    await settle();
    expect(guide()).toHaveTextContent('1 OF 6');
    fireEvent.click(within(guide()).getByRole('button', { name: 'Skip guide' }));
    await settle();
    assertReadingContext();
  });

  it.each(['fictional', 'imported'] as const)(
    'Replay from the first %s step focuses the restarted guide rather than the Help opener',
    async (mode) => {
      if (mode === 'fictional') await demo();
      else await loadedHarness();
      fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
      await settle();
      fireEvent.click(screen.getByRole('button', { name: 'Help' }));
      await settle();
      fireEvent.click(screen.getByRole('button', { name: 'Replay guide' }));
      await settle();
      expect(guide()).toHaveTextContent('1 OF 6');
      expect(within(guide()).getByRole('heading')).toHaveFocus();
    },
  );

  it('Replay guide from fictional Help restarts a paused active tour at its first step', async () => {
    await demo();
    fireEvent.click(screen.getByTestId('node-cond_controller_status'));
    fireEvent.click(screen.getByRole('link', { name: 'Arguments' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    await settle();
    await advance(2);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Replay guide' }));
    await settle();
    expect(guide()).toHaveTextContent('1 OF 6');
    fireEvent.click(within(guide()).getByRole('button', { name: 'Skip guide' }));
    await settle();
    expect(screen.getByRole('link', { name: 'Arguments' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByLabelText('Reasoning inspector')).toHaveAttribute(
      'data-entity-id',
      'cond_controller_status',
    );
  });

  it.each(['finish', 'skip', 'escape'] as const)(
    'restores a previously hidden fictional inspector after %s',
    async (exit) => {
      await demo();
      const preferences = localStorage.getItem('auctis.demo.preferences.v1');
      fireEvent.click(screen.getByRole('button', { name: 'Hide inspector' }));
      fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
      await settle();
      await advance(exit === 'finish' ? 5 : 3);
      if (exit === 'finish') {
        expect(screen.getByRole('button', { name: 'Show inspector' })).toBeVisible();
        fireEvent.click(within(guide()).getByRole('button', { name: 'Finish tour' }));
      } else if (exit === 'skip')
        fireEvent.click(within(guide()).getByRole('button', { name: 'Skip guide' }));
      else fireEvent.keyDown(guide(), { key: 'Escape' });
      await settle();
      expect(screen.getByRole('button', { name: 'Show inspector' })).toBeVisible();
      expect(screen.queryByLabelText('Reasoning inspector')).toBeNull();
      expect(localStorage.getItem('auctis.demo.preferences.v1')).toBe(preferences);
    },
  );

  it('returns focus to the explicit fictional Tour opener after pointer activation with unrelated prior focus', async () => {
    await demo();
    const opener = screen.getByRole('button', { name: 'Tour' });
    screen.getByRole('button', { name: 'Help' }).focus();
    fireEvent.click(opener);
    await settle();
    fireEvent.click(within(guide()).getByRole('button', { name: 'Skip guide' }));
    await settle();
    expect(opener).toHaveFocus();
  });

  it('restores a hidden fictional inspector when leaving the mode during a guide', async () => {
    await demo();
    fireEvent.click(screen.getByRole('button', { name: 'Hide inspector' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tour' }));
    await settle();
    await advance(3);
    fireEvent.click(screen.getByRole('button', { name: 'Import Python Result' }));
    await settle();
    expect(screen.queryByRole('dialog', { name: 'Workspace tour' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fictional Demo' }));
    await settle();
    expect(screen.getByRole('button', { name: 'Show inspector' })).toBeVisible();
    expect(screen.queryByLabelText('Reasoning inspector')).toBeNull();
    fireEvent.click(screen.getByTestId('node-cond_controller_status'));
    await settle();
    expect(screen.getByLabelText('Reasoning inspector')).toHaveAttribute(
      'data-entity-id',
      'cond_controller_status',
    );
  });
});

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const restoreDom: Array<() => void> = [];
const animationFrames = new Set<number>();
function stubDomMethod(target: object, key: string, value: unknown) {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, value });
  restoreDom.push(() => {
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else Reflect.deleteProperty(target, key);
  });
}
vi.mock('../src/providers/engine-inspection', async (original) => ({
  ...(await original<typeof import('../src/providers/engine-inspection')>()),
  createEngineInspectionProvider: () => ({
    capabilities: { manualImport: true, connectedStoredSnapshot: false, liveEngine: false },
    acquire,
  }),
}));

function result(requestId: number): InspectionResult {
  return Object.freeze({
    version: INSPECTION_RESULT_VERSION,
    requestId,
    adapterId: SNAPSHOT_ADAPTER_ID,
    backendSchemaVersion: null,
    execution: 'not-executed',
    acquired: Object.freeze({
      snapshot: parseEngineResult(neutralSnapshotFixture()),
      origin: 'local-file',
      name: 'neutral-fixture.json',
      bytes: 1,
      receivedAt: '2026-12-03T00:00:00Z',
    }),
  });
}

beforeEach(() => {
  acquire.mockReset();
  const schedule = window.requestAnimationFrame.bind(window);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = schedule((time) => {
      animationFrames.delete(id);
      callback(time);
    });
    animationFrames.add(id);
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
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  stubDomMethod(HTMLElement.prototype, 'scrollTo', () => {});
  stubDomMethod(HTMLElement.prototype, 'scrollIntoView', () => {});
  stubDomMethod(HTMLDialogElement.prototype, 'showModal', function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  });
  stubDomMethod(HTMLDialogElement.prototype, 'close', function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});
afterEach(() => {
  cleanup();
  for (const id of animationFrames) window.cancelAnimationFrame(id);
  animationFrames.clear();
  restoreDom
    .splice(0)
    .reverse()
    .forEach((restore) => restore());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('provider envelope rejection is atomic with the inspection workspace', () => {
  it.each([
    'version',
    'requestId',
    'adapterId',
    'backendSchemaVersion',
    'execution',
    'origin',
    'null',
    'missing-acquired',
    'missing-snapshot',
    'unvalidated-snapshot',
    'invalid-bytes',
    'missing-name',
    'invalid-received-at',
  ])(
    'preserves the reader, route, filter, selection and Back history after a bad %s',
    async (field) => {
      acquire.mockImplementationOnce(async (request: InspectionRequest) =>
        result(request.requestId),
      );
      render(<EngineImportApp active returnToDemo={vi.fn()} returnHome={vi.fn()} />);
      const input = screen.getByLabelText('Choose Python JSON file');
      const chooseFile = () =>
        fireEvent.change(input, {
          target: {
            files: [new File(['{}'], 'neutral-fixture.json', { type: 'application/json' })],
          },
        });
      chooseFile();
      await screen.findByRole('button', { name: 'Clear import' });
      fireEvent.click(
        within(screen.getByRole('navigation', { name: 'Imported result navigation' })).getByRole(
          'button',
          { name: 'Source Library' },
        ),
      );
      const search = screen.getByLabelText('Search imported propositions');
      fireEvent.change(search, { target: { value: 'Invented proposition 4.' } });
      fireEvent.click(screen.getByTestId('engine-proposition-fictional-source-a:p4'));
      const inspector = screen.getByLabelText('Selected reasoning inspector');
      expect(inspector).toHaveAttribute('data-entity-id', 'fictional-source-a:p4');
      expect(screen.getByRole('button', { name: 'Back through inspection history' })).toBeEnabled();

      let complete!: (value: InspectionResult) => void;
      let pendingId = 0;
      acquire.mockImplementationOnce(
        (request: InspectionRequest) =>
          new Promise<InspectionResult>((resolve) => {
            pendingId = request.requestId;
            complete = resolve;
          }),
      );
      chooseFile();
      await waitFor(() => expect(acquire).toHaveBeenCalledTimes(2));
      fireEvent.click(screen.getByRole('button', { name: 'Expand source reader' }));
      const reader = screen.getByRole('dialog', { name: 'Supplied source passages' });
      const excerpt = within(reader).getByTestId('source-reader-excerpt').textContent;
      const invalid = { ...result(pendingId) } as unknown as Record<string, unknown>;
      if (field === 'missing-acquired') delete invalid.acquired;
      else if (field === 'missing-snapshot')
        invalid.acquired = { ...result(pendingId).acquired, snapshot: undefined };
      else if (field === 'unvalidated-snapshot')
        invalid.acquired = {
          ...result(pendingId).acquired,
          snapshot: structuredClone(result(pendingId).acquired.snapshot),
        };
      else if (field === 'invalid-bytes')
        invalid.acquired = { ...result(pendingId).acquired, bytes: -1 };
      else if (field === 'missing-name')
        invalid.acquired = { ...result(pendingId).acquired, name: undefined };
      else if (field === 'invalid-received-at')
        invalid.acquired = { ...result(pendingId).acquired, receivedAt: 'not-a-date' };
      else if (field === 'origin')
        invalid.acquired = { ...result(pendingId).acquired, origin: 'local-service' };
      else invalid[field] = field === 'requestId' ? pendingId + 100 : 'unsupported';
      await act(async () =>
        complete((field === 'null' ? null : invalid) as unknown as InspectionResult),
      );

      expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Source Library');
      expect(search).toHaveValue('Invented proposition 4.');
      expect(screen.getByRole('dialog', { name: 'Supplied source passages' })).toBe(reader);
      expect(within(reader).getByTestId('source-reader-excerpt').textContent).toBe(excerpt);
      expect(
        within(reader).queryByText('No proposition is available for this selection.'),
      ).toBeNull();
      expect(inspector).toHaveAttribute('data-entity-id', 'fictional-source-a:p4');
      expect(screen.getByRole('alert')).toHaveTextContent(
        'previous valid result and selection are unchanged',
      );

      fireEvent.click(within(reader).getByRole('button', { name: 'Close source reader' }));
      fireEvent.click(screen.getByRole('button', { name: 'Back through inspection history' }));
      expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Source Library');
      expect(screen.getByLabelText('Selected reasoning inspector')).toHaveAttribute(
        'data-entity-id',
        'scope-check',
      );
      expect(search).toHaveValue('Invented proposition 4.');
      fireEvent.click(screen.getByRole('button', { name: 'Back through inspection history' }));
      expect(screen.getByRole('main')).toHaveAttribute('aria-label', 'Workspace');
    },
  );
});

import { StrictMode, useRef, useState } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModeEntry, WorkspaceHelp } from '../src/components/WorkspaceOrientation';

// jsdom does not implement the browser's dialog top layer. These mocks model opening/
// closing only; focus trapping and native Escape behavior need browser-level verification.
const originalShowModal = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal');
const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close');
const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
});
const closeModal = vi.fn(function (this: HTMLDialogElement) {
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
});

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: showModal,
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: closeModal,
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

function HelpHarness({
  mode = 'imported',
  snapshotPresent = false,
  onClose = () => {},
  onWorkspaceKey = () => {},
  explicitOpener = false,
}: {
  mode?: 'demo' | 'imported';
  snapshotPresent?: boolean;
  onClose?: () => void;
  onWorkspaceKey?: () => void;
  explicitOpener?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const openingButton = useRef<HTMLButtonElement>(null);
  return (
    <div onKeyDown={onWorkspaceKey}>
      <button ref={openingButton} onClick={() => setOpen(true)}>
        Open help
      </button>
      {explicitOpener && <button>Other focused control</button>}
      {open && (
        <WorkspaceHelp
          mode={mode}
          snapshotPresent={snapshotPresent}
          openerElement={explicitOpener ? openingButton.current : undefined}
          close={() => {
            onClose();
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

describe('workspace mode entry', () => {
  function entryFocusHarness({ clipped = true, keyboard = true } = {}) {
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrame = 0;
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.set(++nextFrame, callback);
      return nextFrame;
    });
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id);
    });
    const rendered = render(
      <ModeEntry onDemo={() => {}} onImport={() => {}} onConnected={() => {}} />,
    );
    const configure = (name: string) => {
      const button = screen.getByRole('button', { name });
      const scroll = vi.fn();
      Object.defineProperty(button, 'scrollIntoView', { configurable: true, value: scroll });
      vi.spyOn(button, 'matches').mockReturnValue(keyboard);
      vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
        top: clipped ? window.innerHeight - 20 : 100,
        bottom: clipped ? window.innerHeight + 28 : 148,
        left: 20,
        right: 300,
        width: 280,
        height: 48,
        x: 20,
        y: clipped ? window.innerHeight - 20 : 100,
        toJSON: () => ({}),
      });
      return { button, scroll };
    };
    return {
      configure,
      flush() {
        const queued = [...frames.values()];
        frames.clear();
        queued.forEach((callback) => callback(0));
      },
      cleanup() {
        // Unmount while the RAF shims still exist, then restore them. No queued callback
        // may leak into another test or run after jsdom has been torn down.
        rendered.unmount();
        frames.clear();
        frame.mockRestore();
        cancel.mockRestore();
      },
      unmount: rendered.unmount,
      cancel,
    };
  }

  it.each(['Explore fictional example', 'Inspect local Python result', 'Open connected snapshot'])(
    'reveals a clipped keyboard-focused %s without changing focus',
    (name) => {
      const harness = entryFocusHarness();
      try {
        const { button, scroll } = harness.configure(name);
        button.focus({ preventScroll: true });
        harness.flush();
        expect(scroll).toHaveBeenCalledExactlyOnceWith({
          block: 'center',
          inline: 'nearest',
          behavior: 'instant',
        });
        expect(button).toHaveFocus();
      } finally {
        harness.cleanup();
      }
    },
  );

  it.each([
    { clipped: false, keyboard: true },
    { clipped: true, keyboard: false },
  ])('does not move a visible or pointer-focused choice: %j', (options) => {
    const harness = entryFocusHarness(options);
    try {
      const { button, scroll } = harness.configure('Open connected snapshot');
      button.focus({ preventScroll: true });
      harness.flush();
      expect(scroll).not.toHaveBeenCalled();
    } finally {
      harness.cleanup();
    }
  });

  it('does not scroll a choice after focus has left it', () => {
    const harness = entryFocusHarness();
    try {
      const { button, scroll } = harness.configure('Open connected snapshot');
      button.focus({ preventScroll: true });
      screen.getByRole('heading', { level: 1 }).focus({ preventScroll: true });
      harness.flush();
      expect(scroll).not.toHaveBeenCalled();
    } finally {
      harness.cleanup();
    }
  });

  it('cancels its pending visibility check when the picker unmounts', () => {
    const harness = entryFocusHarness();
    try {
      const { button, scroll } = harness.configure('Open connected snapshot');
      button.focus({ preventScroll: true });
      harness.unmount();
      expect(harness.cancel).toHaveBeenCalled();
      harness.flush();
      expect(scroll).not.toHaveBeenCalled();
    } finally {
      harness.cleanup();
    }
  });

  it('places focus at the arrival heading when the mode picker mounts', () => {
    render(<ModeEntry onDemo={() => {}} onImport={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('dispatches explicit mode choices without opening a file or persisting data itself', async () => {
    const user = userEvent.setup();
    const onDemo = vi.fn();
    const onImport = vi.fn();
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    render(<ModeEntry onDemo={onDemo} onImport={onImport} />);
    expect(onDemo).not.toHaveBeenCalled();
    expect(onImport).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Explore fictional example' }));
    expect(onDemo).toHaveBeenCalledTimes(1);
    expect(onImport).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Inspect local Python result' }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(storage).not.toHaveBeenCalled();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    storage.mockRestore();
  });

  it('keeps fictional absence and local-import limitations distinct', () => {
    render(<ModeEntry onDemo={() => {}} onImport={() => {}} />);
    const demo = screen.getByRole('heading', { name: 'Explore Harborpoint' }).closest('article')!;
    const imported = screen
      .getByRole('heading', { name: 'Inspect a Python result' })
      .closest('article')!;
    expect(within(demo).getByText(/zero verified authorities/)).toBeInTheDocument();
    expect(within(demo).getByText('No judicial source passages supplied')).toBeInTheDocument();
    expect(within(imported).getByText(/refresh requires re-import/)).toBeInTheDocument();
    expect(within(imported).getByText(/No upload or live Python connection/)).toBeInTheDocument();
    expect(within(imported).queryByText(/scenario controls/)).not.toBeInTheDocument();
  });
});

describe('optional workspace help', () => {
  it('opens a named dialog with the close control initially focused', async () => {
    const user = userEvent.setup();
    render(<HelpHarness />);
    await user.click(screen.getByRole('button', { name: 'Open help' }));
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { name: 'Read the reasoning with context.' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Close workspace help' })).toHaveFocus();
  });

  it('closes only help on Escape and restores the actual opening control', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onWorkspaceKey = vi.fn();
    render(<HelpHarness onClose={onClose} onWorkspaceKey={onWorkspaceKey} />);
    const opener = screen.getByRole('button', { name: 'Open help' });
    await user.click(opener);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onWorkspaceKey).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('handles native cancel without letting it escape to the enclosing workspace', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<HelpHarness onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Open help' });
    await user.click(opener);
    const event = new Event('cancel', { cancelable: true, bubbles: true });
    fireEvent(screen.getByRole('dialog'), event);
    expect(event.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(opener).toHaveFocus();
  });

  it('restores the explicit pointer opener even when clicking did not focus it', async () => {
    const user = userEvent.setup();
    render(<HelpHarness explicitOpener />);
    const opener = screen.getByRole('button', { name: 'Open help' });
    screen.getByRole('button', { name: 'Other focused control' }).focus();
    // WebKit pointer activation can leave a different element as activeElement.
    fireEvent.click(opener);
    expect(screen.getByRole('button', { name: 'Close workspace help' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(opener).toHaveFocus();
  });

  it('offers an ordinary close action and a return action with the same bounded scope', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<HelpHarness onClose={onClose} />);
    const opener = screen.getByRole('button', { name: 'Open help' });
    await user.click(opener);
    await user.click(screen.getByRole('button', { name: 'Return to workspace' }));
    expect(opener).toHaveFocus();
    await user.click(opener);
    await user.click(screen.getByRole('button', { name: 'Close workspace help' }));
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(opener).toHaveFocus();
  });

  it('survives StrictMode effect replay without closing the user’s help', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <StrictMode>
        <HelpHarness onClose={onClose} />
      </StrictMode>,
    );
    await user.click(screen.getByRole('button', { name: 'Open help' }));
    expect(screen.getByRole('dialog')).toHaveAttribute('open');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close workspace help' })).toHaveFocus();
  });

  it('uses actual fictional routes and does not borrow imported source capabilities', async () => {
    const user = userEvent.setup();
    render(<HelpHarness mode="demo" />);
    await user.click(screen.getByRole('button', { name: 'Open help' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText('Open Questions')).toBeInTheDocument();
    expect(dialog.getByText('Scenario Lab')).toBeInTheDocument();
    expect(dialog.getByText(/No judicial passages are supplied/)).toBeInTheDocument();
    expect(dialog.queryByText('Missing Records')).not.toBeInTheDocument();
    expect(dialog.queryByText('Supplied passages')).not.toBeInTheDocument();
  });

  it('explains an unloaded import before describing unavailable inspection routes', async () => {
    const user = userEvent.setup();
    render(<HelpHarness mode="imported" />);
    await user.click(screen.getByRole('button', { name: 'Open help' }));
    expect(screen.getByText(/No result is loaded/)).toBeInTheDocument();
    expect(
      screen.getByText(/Clear import removes it from the workspace, not from your disk/),
    ).toBeInTheDocument();
  });

  it('omits the empty-state message once a snapshot is present', async () => {
    const user = userEvent.setup();
    render(<HelpHarness mode="imported" snapshotPresent />);
    await user.click(screen.getByRole('button', { name: 'Open help' }));
    expect(screen.queryByText(/No result is loaded/)).not.toBeInTheDocument();
    expect(screen.getByText('Missing Records')).toBeInTheDocument();
    expect(screen.getByText(/Structure checks do not authenticate sources/)).toBeInTheDocument();
  });

  it('searches terms and definitions without changing their independent meanings', async () => {
    const user = userEvent.setup();
    render(<HelpHarness snapshotPresent />);
    await user.click(screen.getByRole('button', { name: 'Open help' }));
    const search = screen.getByRole('searchbox', { name: 'Search workspace terms' });
    await user.type(search, 'same proposition');
    expect(screen.getByText('Retrieved context', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.queryByText('Candidate proposition', { selector: 'dt' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('1 of 15 terms');
    await user.clear(search);
    expect(screen.getByRole('status')).toHaveTextContent('15 of 15 terms');
    expect(screen.getByText('Source authenticity', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Legal support', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Factual assessment', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Workflow availability', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Source attribution', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Prerequisite', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Missing record', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Engine summary', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('Unresolved', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText('No matter evidence', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.getByText(/They do not establish that the court adopted/)).toBeInTheDocument();
    expect(screen.getByText(/not an uploaded document, evidence on file/)).toBeInTheDocument();
    expect(screen.getByText(/Read \(Expand source reader\)/)).toHaveTextContent(
      'Back through inspection history',
    );
  });

  it('provides an honest empty glossary result and permits recovery', async () => {
    const user = userEvent.setup();
    render(<HelpHarness />);
    await user.click(screen.getByRole('button', { name: 'Open help' }));
    const search = screen.getByRole('searchbox', { name: 'Search workspace terms' });
    await user.type(search, 'no-such-term');
    expect(screen.getByText(/No matching terms/)).toBeInTheDocument();
    await user.clear(search);
    expect(screen.queryByText(/No matching terms/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/interface exploration, not a legal review checklist/),
    ).toBeInTheDocument();
  });
});

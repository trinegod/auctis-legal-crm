import { StrictMode, useRef, useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ColorGuide,
  WorkspaceGuide,
  type GuideCloseReason,
  type GuideStep,
} from '../src/components/WorkspaceGuide';

const steps: GuideStep[] = Array.from({ length: 6 }, (_, index) => ({
  id: `step-${index}`,
  title: `Inspect section ${index + 1}`,
  body: `Authored interface explanation ${index + 1}.`,
  target: `[data-guide="section-${index}"]`,
}));
let frames: Map<number, FrameRequestCallback>;
let observers: { callback: ResizeObserverCallback; disconnected: boolean }[];
let scroll: ReturnType<typeof vi.fn>;
let frameId = 0;
const rect = (left: number, top: number, width: number, height: number) =>
  ({
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({}),
  }) as DOMRect;

beforeEach(() => {
  frames = new Map();
  observers = [];
  scroll = vi.fn();
  vi.stubGlobal('innerWidth', 1440);
  vi.stubGlobal('innerHeight', 900);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    frames.set(++frameId, callback);
    return frameId;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
    frames.delete(id);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      entry: (typeof observers)[number];
      constructor(callback: ResizeObserverCallback) {
        this.entry = { callback, disconnected: false };
        observers.push(this.entry);
      }
      observe() {}
      disconnect() {
        this.entry.disconnected = true;
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.matches('.workspace-guide')) {
      const compact = this.classList.contains('guide-compact');
      return rect(
        0,
        0,
        compact ? Math.min(680, innerWidth - 24) : innerHeight < 600 ? 350 : 380,
        compact ? 110 : 320,
      );
    }
    return rect(
      Number(this.dataset.left ?? 300),
      Number(this.dataset.top ?? 100),
      Number(this.dataset.width ?? 200),
      Number(this.dataset.height ?? 80),
    );
  });
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (
    this: HTMLElement,
  ) {
    return (this.dataset.zero ? [] : [this.getBoundingClientRect()]) as unknown as DOMRectList;
  });
  vi.stubGlobal('scrollTo', vi.fn());
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: scroll,
  });
});

describe('native color guide opener lifecycle', () => {
  let originalMethods: Array<[string, PropertyDescriptor | undefined]>;
  beforeEach(() => {
    originalMethods = ['showModal', 'close'].map((name) => [
      name,
      Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, name),
    ]);
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      configurable: true,
      value: vi.fn(function (this: HTMLDialogElement) {
        this.open = true;
        this.querySelector<HTMLButtonElement>('button')?.focus();
      }),
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', {
      configurable: true,
      value: vi.fn(function (this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      }),
    });
  });
  afterEach(() => {
    cleanup();
    for (const [name, descriptor] of originalMethods) {
      if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
      else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
    }
  });

  function openers() {
    const outside = document.createElement('div');
    const actual = document.createElement('button');
    const previous = document.createElement('button');
    actual.textContent = 'Actual Colors opener';
    previous.textContent = 'Previously focused Help';
    outside.append(actual, previous);
    document.body.append(outside);
    return { outside, actual, previous };
  }

  it('returns to the explicit pointer opener rather than an unrelated previously focused control', () => {
    const { outside, actual, previous } = openers();
    try {
      previous.focus();
      const rendered = render(<ColorGuide openerElement={actual} close={vi.fn()} />);
      expect(screen.getByRole('button', { name: 'Close color guide' })).toHaveFocus();
      rendered.unmount();
      expect(actual).toHaveFocus();
    } finally {
      outside.remove();
    }
  });

  it.each(['hidden', 'inert'] as const)(
    'does not return focus into a %s inactive workspace',
    (attribute) => {
      const { outside, actual, previous } = openers();
      try {
        const rendered = render(<ColorGuide openerElement={actual} close={vi.fn()} />);
        actual.setAttribute(attribute, '');
        previous.focus();
        rendered.unmount();
        expect(previous).toHaveFocus();
        expect(actual).not.toHaveFocus();
      } finally {
        outside.remove();
      }
    },
  );

  it('captures the focused fallback before native showModal moves focus', () => {
    const { outside, actual } = openers();
    try {
      actual.focus();
      const rendered = render(<ColorGuide close={vi.fn()} />);
      rendered.unmount();
      expect(actual).toHaveFocus();
    } finally {
      outside.remove();
    }
  });

  it('keeps the original fallback and never emits native close during StrictMode replay', () => {
    const { outside, actual } = openers();
    try {
      actual.focus();
      const close = vi.fn();
      const rendered = render(
        <StrictMode>
          <ColorGuide close={close} />
        </StrictMode>,
      );
      expect(screen.getByRole('dialog', { name: 'What the colors mean' })).toBeVisible();
      expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledOnce();
      expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
      expect(close).not.toHaveBeenCalled();
      rendered.unmount();
      expect(actual).toHaveFocus();
      expect(close).not.toHaveBeenCalled();
    } finally {
      outside.remove();
    }
  });
});
afterEach(() => {
  cleanup();
  expect(frames.size).toBe(0);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});
function flush() {
  act(() => {
    const queued = [...frames.values()];
    frames.clear();
    queued.forEach((callback) => callback(0));
  });
}
function Harness({
  initial = 0,
  paused = false,
  guideSteps = steps,
  hidden = false,
  inert = false,
  zero = false,
  top = 100,
  version = 'a',
  wide = false,
  onStep = vi.fn(),
  onClose = vi.fn(),
  onEscape = vi.fn(),
  onAction = vi.fn(),
}: {
  initial?: number;
  paused?: boolean;
  guideSteps?: GuideStep[];
  hidden?: boolean;
  inert?: boolean;
  zero?: boolean;
  top?: number;
  version?: string;
  wide?: boolean;
  onStep?: (index: number) => void;
  onClose?: (reason: GuideCloseReason) => void;
  onEscape?: () => void;
  onAction?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(initial);
  return (
    <div
      onKeyDown={(event) => {
        if (event.key === 'Escape') onEscape();
      }}
    >
      <button data-guide="section-0">Outside matching target</button>
      <div ref={root}>
        <button onClick={onAction}>Use workspace</button>
        <div hidden={hidden} inert={inert}>
          {steps.map((item, index) => (
            <div
              key={`${item.id}-${version}`}
              data-guide={`section-${index}`}
              data-zero={zero || undefined}
              data-top={top}
              data-left={wide ? 178 : 300}
              data-width={wide ? 526 : 200}
              data-height={wide ? 120 : 80}
            >
              Real section {index + 1}
            </div>
          ))}
        </div>
      </div>
      <WorkspaceGuide
        steps={guideSteps}
        step={step}
        onStep={(next) => {
          onStep(next);
          setStep(next);
        }}
        close={onClose}
        rootRef={root}
        boundary="Supplied output · no legal verification"
        modeLabel="Imported result"
        paused={paused}
      />
    </div>
  );
}

describe('controlled contextual workspace guide', () => {
  it('is nonmodal, has six controlled steps, and leaves ordinary actions available', () => {
    const onStep = vi.fn(),
      onAction = vi.fn();
    render(<Harness onStep={onStep} onAction={onAction} />);
    flush();
    const guide = screen.getByRole('dialog', { name: 'Workspace tour' });
    expect(guide).toHaveAttribute('aria-modal', 'false');
    expect(guide).toHaveTextContent('1 OF 6');
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Use workspace' }));
    expect(onAction).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    flush();
    expect(onStep).toHaveBeenLastCalledWith(1);
    expect(guide).toHaveTextContent('2 OF 6');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    flush();
    expect(onStep).toHaveBeenLastCalledWith(0);
  });

  it('resolves an authored anchor only inside its active root', () => {
    render(<Harness />);
    flush();
    expect(screen.getByText('Real section 1')).toHaveClass('guide-target');
    expect(screen.getByText('Outside matching target')).not.toHaveClass('guide-target');
    expect(document.querySelectorAll('.guide-target')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Inspect section 1' })).toHaveFocus();
  });

  it('focuses a real highlighted control without activating it or changing its tab semantics', () => {
    const onAction = vi.fn();
    const rendered = render(
      <Harness guideSteps={[{ ...steps[0], target: 'button' }]} onAction={onAction} />,
    );
    flush();
    const target = screen.getByRole('button', { name: 'Use workspace' });
    fireEvent.click(screen.getByRole('button', { name: 'Focus highlighted section' }));
    expect(target).toHaveFocus();
    expect(target).not.toHaveAttribute('tabindex');
    expect(onAction).not.toHaveBeenCalled();
    rendered.rerender(
      <Harness guideSteps={[{ ...steps[0], target: 'button' }]} onAction={onAction} paused />,
    );
    expect(target).toHaveFocus();
    rendered.rerender(
      <Harness guideSteps={[{ ...steps[0], target: 'button' }]} onAction={onAction} />,
    );
    flush();
    expect(target).toHaveFocus();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('temporarily focuses static content and removes only its own tabindex on blur or cleanup', () => {
    const rendered = render(<Harness />);
    flush();
    const target = screen.getByText('Real section 1');
    fireEvent.click(screen.getByRole('button', { name: 'Focus highlighted section' }));
    expect(target).toHaveFocus();
    expect(target).toHaveAttribute('tabindex', '-1');
    screen.getByRole('button', { name: 'Use workspace' }).focus();
    expect(target).not.toHaveAttribute('tabindex');
    fireEvent.click(screen.getByRole('button', { name: 'Focus highlighted section' }));
    target.setAttribute('tabindex', '0');
    rendered.unmount();
    expect(target).toHaveAttribute('tabindex', '0');
  });

  it('does not offer target focus for an unavailable anchor or steal focus from an open modal', async () => {
    const rendered = render(<Harness hidden />);
    flush();
    expect(screen.queryByRole('button', { name: 'Focus highlighted section' })).toBeNull();
    rendered.rerender(<Harness />);
    await act(async () => {});
    flush();
    const modal = document.createElement('dialog');
    modal.open = true;
    const button = document.createElement('button');
    modal.append(button);
    document.body.append(modal);
    button.focus();
    fireEvent.click(screen.getByRole('button', { name: 'Focus highlighted section' }));
    expect(button).toHaveFocus();
    modal.remove();
  });

  it.each(['hidden', 'inert', 'zero'] as const)(
    'explains a %s anchor without highlighting or revealing it',
    (condition) => {
      render(<Harness {...{ [condition]: true }} />);
      flush();
      expect(screen.getByRole('status')).toHaveTextContent('not available');
      expect(document.querySelector('.guide-target')).toBeNull();
      expect(scroll).not.toHaveBeenCalled();
      expect(screen.getByRole('heading', { name: 'Inspect section 1' })).toHaveFocus();
    },
  );

  it.each(['disabled', 'aria-disabled', 'transparent'] as const)(
    'explains a %s control rather than inviting an unavailable action',
    (kind) => {
      render(<Harness guideSteps={[{ ...steps[0], target: 'button' }]} />);
      const target = screen.getByRole('button', { name: 'Use workspace' });
      if (kind === 'disabled') target.setAttribute('disabled', '');
      else if (kind === 'aria-disabled') target.setAttribute('aria-disabled', 'true');
      else target.style.opacity = '0';
      flush();
      expect(screen.getByRole('status')).toHaveTextContent('not available');
      expect(target).not.toHaveClass('guide-target');
    },
  );

  it('uses an authored absent-source fallback rather than inventing a target', () => {
    render(
      <Harness
        guideSteps={[
          {
            ...steps[0],
            target: '.not-supplied',
            unavailable: 'No propositions were supplied. Continue to the record requests.',
          },
        ]}
      />,
    );
    flush();
    expect(screen.getByRole('status')).toHaveTextContent('No propositions were supplied');
    expect(screen.getByRole('button', { name: 'Finish tour' })).toBeEnabled();
  });

  it('handles a malformed selector as unavailable rather than throwing', () => {
    render(<Harness guideSteps={[{ ...steps[0], target: '[' }]} />);
    flush();
    expect(screen.getByRole('status')).toHaveTextContent('not available');
  });

  it.each([
    ['Close guided tour', 'close'],
    ['Skip guide', 'skip'],
  ] as const)('reports %s once without owning return navigation', (label, reason) => {
    const close = vi.fn();
    render(<Harness onClose={close} />);
    flush();
    const control = screen.getByRole('button', { name: label });
    fireEvent.click(control);
    fireEvent.click(control);
    expect(close).toHaveBeenCalledExactlyOnceWith(reason);
  });

  it('finishes at the final step and delegates restoration to its owner', () => {
    const close = vi.fn();
    render(<Harness initial={5} onClose={close} />);
    flush();
    fireEvent.click(screen.getByRole('button', { name: 'Finish tour' }));
    expect(close).toHaveBeenCalledExactlyOnceWith('finish');
  });

  it('handles Escape before the enclosing inspector and does not process it twice', () => {
    const close = vi.fn(),
      enclosing = vi.fn();
    render(<Harness onClose={close} onEscape={enclosing} />);
    flush();
    fireEvent.keyDown(screen.getByRole('button', { name: 'Use workspace' }), { key: 'Escape' });
    expect(close).toHaveBeenCalledExactlyOnceWith('escape');
    expect(enclosing).not.toHaveBeenCalled();
  });

  it('yields Escape and initial focus to an already-open source/help dialog', () => {
    const close = vi.fn();
    const modal = document.createElement('dialog');
    modal.open = true;
    const control = document.createElement('button');
    modal.append(control);
    document.body.append(modal);
    control.focus();
    render(<Harness onClose={close} />);
    flush();
    fireEvent.keyDown(control, { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();
    expect(control).toHaveFocus();
    modal.remove();
  });

  it('reveals clipped anchors once per step, never on resize, scrolling, or unrelated rerenders', () => {
    const rendered = render(<Harness top={1000} />);
    flush();
    expect(scroll).toHaveBeenCalledTimes(1);
    fireEvent.resize(window);
    fireEvent.scroll(window);
    flush();
    rendered.rerender(<Harness top={1000} onAction={vi.fn()} />);
    flush();
    expect(scroll).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    flush();
    expect(scroll).toHaveBeenCalledTimes(2);
  });

  it('re-resolves same-size replaced anchors without revealing the step again', async () => {
    const rendered = render(<Harness version="a" top={1000} />);
    flush();
    const original = screen.getByText('Real section 1');
    expect(original).toHaveClass('guide-target');
    rendered.rerender(<Harness version="b" top={1000} />);
    await act(async () => {
      await Promise.resolve();
    });
    flush();
    expect(screen.getByText('Real section 1')).not.toBe(original);
    expect(screen.getByText('Real section 1')).toHaveClass('guide-target');
    expect(original).not.toHaveClass('guide-target');
    expect(scroll).toHaveBeenCalledTimes(1);
    screen.getByText('Real section 1').setAttribute('aria-hidden', 'true');
    await act(async () => {
      await Promise.resolve();
    });
    flush();
    expect(screen.getByRole('status')).toHaveTextContent('not available');
    expect(document.querySelector('.guide-target')).toBeNull();
  });

  it('does not scroll a fully visible target', () => {
    render(<Harness />);
    flush();
    expect(scroll).not.toHaveBeenCalled();
  });

  it('pauses cleanly and resumes without stealing modal-return focus or scrolling again', () => {
    const rendered = render(<Harness top={1000} />);
    flush();
    rendered.rerender(<Harness paused top={1000} />);
    flush();
    expect(screen.queryByRole('dialog', { name: 'Workspace tour' })).toBeNull();
    expect(document.querySelector('.guide-target')).toBeNull();
    const opener = screen.getByRole('button', { name: 'Use workspace' });
    opener.focus();
    rendered.rerender(<Harness top={1000} />);
    flush();
    expect(screen.getByText('Real section 1')).toHaveClass('guide-target');
    expect(opener).toHaveFocus();
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it('keeps the initial reveal when a ResizeObserver notification arrives before its frame', () => {
    render(<Harness top={1000} />);
    act(() => observers[0].callback([], {} as ResizeObserver));
    flush();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('heading', { name: 'Inspect section 1' })).toHaveFocus();
  });

  it('cancels queued work and removes observers/highlights/listeners on unmount', () => {
    const close = vi.fn();
    const rendered = render(<Harness top={1000} onClose={close} />);
    rendered.unmount();
    flush();
    expect(scroll).not.toHaveBeenCalled();
    expect(observers.every((observer) => observer.disconnected)).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();
  });

  it('does not run a pending reveal or focus after an early close request', () => {
    const close = vi.fn();
    render(<Harness top={1000} onClose={close} />);
    const opener = screen.getByRole('button', { name: 'Use workspace' });
    opener.focus();
    fireEvent.click(screen.getByRole('button', { name: 'Skip guide' }));
    flush();
    expect(close).toHaveBeenCalledExactlyOnceWith('skip');
    expect(scroll).not.toHaveBeenCalled();
    expect(opener).toHaveFocus();
  });

  it('survives StrictMode effect replay with one initial reveal and clean highlighting', () => {
    render(
      <StrictMode>
        <Harness top={1000} />
      </StrictMode>,
    );
    flush();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('.guide-target')).toHaveLength(1);
  });

  it('docks when a full panel cannot fit, keeps the target exposed, and preserves step on expand/collapse', () => {
    vi.stubGlobal('innerWidth', 720);
    vi.stubGlobal('innerHeight', 450);
    render(<Harness top={174} wide />);
    flush();
    flush();
    const guide = screen.getByRole('dialog', { name: 'Workspace tour' });
    expect(guide).toHaveClass('guide-compact');
    const left = Number.parseFloat(guide.style.left);
    const top = Number.parseFloat(guide.style.top);
    expect(left >= 12 && left + 680 <= 708 && top >= 12 && top + 110 <= 438).toBe(true);
    expect(left + 680 <= 178 || left >= 704 || top + 110 <= 174 || top >= 294).toBe(true);
    expect(screen.getByRole('button', { name: 'Next' })).toBeVisible();
    const read = screen.getByRole('button', { name: 'Read guide step' });
    fireEvent.click(read);
    flush();
    expect(guide).not.toHaveClass('guide-compact');
    expect(screen.getByRole('button', { name: 'Show highlighted section' })).toHaveFocus();
    expect(screen.getByText(steps[0].body)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Show highlighted section' }));
    flush();
    expect(guide).toHaveClass('guide-compact');
    expect(screen.getByRole('button', { name: 'Read guide step' })).toHaveFocus();
    expect(guide).toHaveTextContent('1 OF 6');
  });

  it('does not persist guide text, steps, mode, or imported context', () => {
    const local = vi.spyOn(Storage.prototype, 'setItem');
    render(<Harness />);
    flush();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    flush();
    expect(local).not.toHaveBeenCalled();
    expect(screen.getByText('Supplied output · no legal verification')).toBeVisible();
  });
});

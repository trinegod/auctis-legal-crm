import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { ArrowLeft, ArrowRight, X, Compass } from 'lucide-react';
import { focusGuideReturn } from './guide-context';
import './WorkspaceGuide.css';

/** Authored interface guidance only. Owners keep navigation and legal data separate. */
export interface GuideStep {
  id: string;
  title: string;
  body: string;
  /** An authored selector, resolved only within the active workspace root. */
  target: string;
  unavailable?: string;
}
export type GuideCloseReason = 'close' | 'skip' | 'finish' | 'escape';

function visibleTarget(root: HTMLElement | null, selector: string) {
  if (!root || root.closest('[hidden], [inert], [aria-hidden="true"]')) return null;
  let target: HTMLElement | null;
  try {
    target = root.querySelector<HTMLElement>(selector);
  } catch {
    return null;
  }
  if (
    !target ||
    !target.isConnected ||
    target.closest('[hidden], [inert], [aria-hidden="true"]') ||
    target.matches(':disabled') ||
    target.getAttribute('aria-disabled') === 'true' ||
    !target.getClientRects().length
  )
    return null;
  const style = getComputedStyle(target);
  const bounds = target.getBoundingClientRect();
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    style.visibility === 'collapse' ||
    style.opacity === '0' ||
    bounds.width <= 0 ||
    bounds.height <= 0
  )
    return null;
  return target;
}

function anotherDialogOpen() {
  // Native source/help dialogs own Escape and focus while they are open.
  return Boolean(document.querySelector('dialog[open]:not([data-workspace-guide])'));
}

/**
 * A controlled, nonmodal guide shared by the fictional and imported workspaces.
 * The owner prepares each destination and restores context/focus on close. No
 * imported identifiers, snapshot, navigation history or preferences live here.
 */
export function WorkspaceGuide({
  steps,
  step,
  onStep,
  close,
  rootRef,
  boundary,
  modeLabel,
  paused = false,
}: {
  steps: readonly GuideStep[];
  step: number;
  onStep: (index: number) => void;
  close: (reason: GuideCloseReason) => void;
  rootRef: RefObject<HTMLElement | null>;
  boundary: string;
  modeLabel: string;
  paused?: boolean;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const revealedStep = useRef<string | null>(null);
  const closing = useRef(false);
  const [unavailable, setUnavailable] = useState(false);
  const [dockedStep, setDockedStep] = useState<string | null>(null);
  const [reading, setReading] = useState<{ key: string; expanded: boolean } | null>(null);
  const fullSize = useRef<{ key: string; width: number; height: number } | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const focusToggle = useRef(false);
  const restoreTargetFocus = useRef<(() => void) | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const headingId = useId();
  const descriptionId = useId();
  const current = steps[step];
  const stepKey = current ? `${step}:${current.id}` : '';
  const selector = current?.target ?? '';
  const compact = reading?.key === stepKey ? !reading.expanded : dockedStep === stepKey;

  function requestClose(reason: GuideCloseReason) {
    if (closing.current) return;
    closing.current = true;
    close(reason);
  }

  function focusHighlightedSection() {
    const target = visibleTarget(rootRef.current, selector);
    if (!target || anotherDialogOpen()) return;
    restoreTargetFocus.current?.();
    // Static headings/regions can receive focus without joining the tab order.
    // Native controls retain their existing semantics; this never activates them.
    if (
      !target.matches('a[href], button, input, select, textarea, [tabindex], [contenteditable]')
    ) {
      target.setAttribute('tabindex', '-1');
      const restore = () => {
        if (target.getAttribute('tabindex') === '-1') target.removeAttribute('tabindex');
        target.removeEventListener('blur', restore);
        restoreTargetFocus.current = null;
      };
      target.addEventListener('blur', restore, { once: true });
      restoreTargetFocus.current = restore;
    }
    // Avoid a pending initial reveal taking focus back from this explicit action.
    revealedStep.current = stepKey;
    focusToggle.current = false;
    if (dockedStep === stepKey) setReading({ key: stepKey, expanded: false });
    target.focus({ preventScroll: true });
    const bounds = target.getBoundingClientRect();
    if (
      bounds.top < 12 ||
      bounds.left < 12 ||
      bounds.bottom > innerHeight - 12 ||
      bounds.right > innerWidth - 12
    )
      target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  }

  useEffect(() => () => restoreTargetFocus.current?.(), [paused, stepKey]);

  useLayoutEffect(() => {
    if (paused || !stepKey) return;
    let frame = 0;
    let revealFrame = 0;
    let highlighted: HTMLElement | null = null;
    let disposed = false;
    const observer = new ResizeObserver(schedule);
    const mutations = new MutationObserver((records) => {
      const relevant = records.some((record) => {
        if (!(record.target instanceof Element)) return false;
        if (record.target.closest('[data-workspace-guide]')) return false;
        if (record.type === 'attributes' && record.attributeName === 'class') {
          const withoutHighlight = (value: string | null) =>
            (value ?? '')
              .split(/\s+/)
              .filter((name) => name && name !== 'guide-target')
              .sort()
              .join(' ');
          if (
            withoutHighlight(record.oldValue) ===
            withoutHighlight(record.target.getAttribute('class'))
          )
            return false;
        }
        return true;
      });
      if (relevant) schedule();
    });

    function measure() {
      const surface = panel.current;
      if (disposed || closing.current || !surface) return;
      const target = visibleTarget(rootRef.current, selector);
      if (highlighted !== target) {
        highlighted?.classList.remove('guide-target');
        highlighted = target;
        highlighted?.classList.add('guide-target');
        if (target) observer.observe(target);
      }
      setUnavailable(!target);
      const bounds = surface.getBoundingClientRect();
      if (!compact) fullSize.current = { key: stepKey, width: bounds.width, height: bounds.height };
      const padding = 12;
      const anchor = target?.getBoundingClientRect();
      function place(width: number, height: number) {
        const maxLeft = Math.max(padding, innerWidth - width - padding);
        const maxTop = Math.max(padding, innerHeight - height - padding);
        if (!anchor) return { left: maxLeft, top: maxTop, overlap: 0, score: 0 };
        const gap = 16;
        const options = [
          { left: anchor.right + gap, top: anchor.top },
          { left: anchor.left - width - gap, top: anchor.top },
          { left: anchor.left, top: anchor.bottom + gap },
          { left: anchor.left, top: anchor.top - height - gap },
        ].map((candidate) => {
          const left = Math.min(maxLeft, Math.max(padding, candidate.left));
          const top = Math.min(maxTop, Math.max(padding, candidate.top));
          const overlap =
            Math.max(0, Math.min(left + width, anchor.right) - Math.max(left, anchor.left)) *
            Math.max(0, Math.min(top + height, anchor.bottom) - Math.max(top, anchor.top));
          return {
            left,
            top,
            overlap,
            score: overlap * 100 + Math.abs(left - candidate.left) + Math.abs(top - candidate.top),
          };
        });
        options.sort((a, b) => a.score - b.score);
        return options[0];
      }
      const full = fullSize.current?.key === stepKey ? fullSize.current : bounds;
      const fullPlacement = place(full.width, full.height);
      setDockedStep(fullPlacement.overlap > 0 ? stepKey : null);
      const next = place(bounds.width, bounds.height);
      setPosition((previous) =>
        previous?.left === next.left && previous.top === next.top
          ? previous
          : { left: next.left, top: next.top },
      );
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }
    revealFrame = requestAnimationFrame(() => {
      if (disposed || closing.current) return;
      const firstVisit = revealedStep.current !== stepKey;
      const target = visibleTarget(rootRef.current, selector);
      if (firstVisit && target && !anotherDialogOpen()) {
        const bounds = target.getBoundingClientRect();
        if (
          bounds.top < 12 ||
          bounds.left < 12 ||
          bounds.bottom > innerHeight - 12 ||
          bounds.right > innerWidth - 12
        )
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      }
      measure();
      if (firstVisit && !anotherDialogOpen()) heading.current?.focus({ preventScroll: true });
      revealedStep.current = stepKey;
    });
    if (panel.current) observer.observe(panel.current);
    if (rootRef.current) {
      observer.observe(rootRef.current);
      // Ordinary navigation can replace an anchor without changing root geometry.
      // Ignore the guide's own subtree and highlight-only class edits to avoid loops.
      mutations.observe(rootRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: [
          'hidden',
          'inert',
          'aria-hidden',
          'disabled',
          'aria-disabled',
          'class',
          'style',
        ],
      });
    }
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(revealFrame);
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      highlighted?.classList.remove('guide-target');
    };
  }, [compact, paused, rootRef, selector, stepKey]);

  useLayoutEffect(() => {
    if (focusToggle.current && !paused) {
      toggle.current?.focus({ preventScroll: true });
      focusToggle.current = false;
    }
  }, [compact, paused]);

  useEffect(() => {
    if (paused || !current) return;
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || anotherDialogOpen()) return;
      event.preventDefault();
      event.stopPropagation();
      if (closing.current) return;
      closing.current = true;
      close('escape');
    }
    // Capture before an enclosing inspector's Escape handler; open modals still take precedence.
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [close, current, paused]);

  if (paused || !current) return null;
  return (
    <dialog
      open
      ref={panel}
      data-workspace-guide
      className={`workspace-guide ${compact ? 'guide-compact' : ''}`}
      aria-label="Workspace tour"
      aria-modal="false"
      aria-describedby={descriptionId}
      style={position ? { ...position, right: 'auto', bottom: 'auto' } : undefined}
    >
      <header className="guide-heading-row">
        <div className="guide-heading-copy">
          <span className="eyebrow">
            <Compass size={15} aria-hidden="true" /> WORKSPACE TOUR · {step + 1} OF {steps.length}
          </span>
          <h2
            id={headingId}
            ref={heading}
            tabIndex={-1}
            title={compact ? current.title : undefined}
          >
            {current.title}
          </h2>
        </div>
        <button
          className="icon-button"
          aria-label="Close guided tour"
          onClick={() => requestClose('close')}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      <div className="guide-reading" hidden={compact} tabIndex={0} aria-label="Current guide step">
        <span className="guide-mode">{modeLabel}</span>
        <p id={descriptionId}>{current.body}</p>
        {unavailable && (
          <p className="guide-unavailable" role="status">
            {current.unavailable ??
              'This section is not available to highlight in the current view. You can continue the guide or close it and return to your workspace.'}
          </p>
        )}
        <p className="guide-boundary">{boundary}</p>
      </div>
      <footer className="guide-actions">
        {!unavailable && (
          <button className="guide-focus button" onClick={focusHighlightedSection}>
            Focus highlighted section
          </button>
        )}
        {(compact || dockedStep === stepKey) && (
          <button
            ref={toggle}
            className="guide-toggle button"
            onClick={() => {
              focusToggle.current = true;
              setReading({ key: stepKey, expanded: compact });
            }}
          >
            {compact ? 'Read guide step' : 'Show highlighted section'}
          </button>
        )}
        <div className="guide-step-actions">
          {!compact && (
            <button className="button" disabled={step === 0} onClick={() => onStep(step - 1)}>
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </button>
          )}
          {step === steps.length - 1 ? (
            <button className="button primary" onClick={() => requestClose('finish')}>
              Finish tour
            </button>
          ) : (
            <button className="button primary" onClick={() => onStep(step + 1)}>
              Next <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        <button className="guide-skip" onClick={() => requestClose('skip')}>
          Skip guide
        </button>
      </footer>
    </dialog>
  );
}

export function ColorGuide({
  close,
  openerElement,
}: {
  close: () => void;
  openerElement?: HTMLElement | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const capturedOpener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    // Preserve the pre-dialog fallback through StrictMode's effect replay.
    const opener =
      openerElement ??
      capturedOpener.current ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    capturedOpener.current = opener;
    if (ref.current && !ref.current.open) ref.current.showModal();
    // Closing here would emit onClose during StrictMode replay and dismiss it.
    return () => focusGuideReturn(opener, null);
  }, [openerElement]);
  return (
    <dialog
      ref={ref}
      className="about-dialog color-guide"
      aria-labelledby="colors-heading"
      onClose={close}
    >
      <div className="dialog-heading">
        <span className="eyebrow">READ THE WORKSPACE</span>
        <button
          className="icon-button"
          aria-label="Close color guide"
          onClick={() => ref.current?.close()}
        >
          <X size={20} />
        </button>
      </div>
      <h2 id="colors-heading">What the colors mean</h2>
      <p>
        Color helps you locate a role or state. Read the label and explanation before interpreting
        it.
      </p>
      <dl className="color-key">
        <div>
          <dt>
            <span className="color-swatch tone-blue" />
            Blue
          </dt>
          <dd>
            Selection, actions and fictional assumptions. An assumed fact is not established
            evidence.
          </dd>
        </div>
        <div>
          <dt>
            <span className="color-swatch tone-amber" />
            Amber
          </dt>
          <dd>Unresolved conditions, missing verification or attorney review required.</dd>
        </div>
        <div>
          <dt>
            <span className="color-swatch tone-green" />
            Green
          </dt>
          <dd>
            A supporting argument’s role. It does not mean legally correct, verified or approved.
          </dd>
        </div>
        <div>
          <dt>
            <span className="color-swatch tone-coral" />
            Coral
          </dt>
          <dd>A challenge or undermining argument. It does not mean the matter fails.</dd>
        </div>
        <div>
          <dt>
            <span className="color-swatch tone-neutral" />
            Gray
          </dt>
          <dd>Context or a neutral state. The written label explains what is known or missing.</dd>
        </div>
      </dl>
      <p className="guide-boundary">Hypothetical demo data · zero verified authorities</p>
      <button className="button primary" onClick={() => ref.current?.close()}>
        Return to workspace
      </button>
    </dialog>
  );
}

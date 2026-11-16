import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X, Compass } from 'lucide-react';
import { useWorkspace, type View } from '../state/workspace';
import './WorkspaceGuide.css';

interface GuideStep {
  title: string;
  body: string;
  target: string;
  view: View;
  entity?: string;
}

const steps: GuideStep[] = [
  {
    title: 'Start with the question',
    body: 'The legal question organizes this fictional matter. Undetermined means required facts or legal review are still missing. This tour explains the interface without changing your scenario inputs.',
    target: '.question-heading',
    view: 'workspace',
  },
  {
    title: 'Select a condition',
    body: 'Each card is a named part of the reasoning. Disclosure adequacy is selected here. The outline offers the same six records and explains their relationships in text.',
    target: '[data-testid="node-cond_disclosure_adequacy"]',
    view: 'workspace',
    entity: 'cond_disclosure_adequacy',
  },
  {
    title: 'Inspect the explanation',
    body: 'The inspector follows the selected record. Read its status, why it matters, competing arguments, evidence and unresolved questions. Selection does not verify the record.',
    target: '.inspector-identity',
    view: 'workspace',
    entity: 'cond_disclosure_adequacy',
  },
  {
    title: 'Examine competing reasoning',
    body: 'Green identifies a supporting role; coral identifies a challenge. Neither color means an argument is correct. Follow the linked evidence and sources to assess support.',
    target: '[data-testid="node-arg_disclosure_vulnerability"]',
    view: 'arguments',
    entity: 'arg_disclosure_vulnerability',
  },
  {
    title: 'Check what the source actually provides',
    body: 'This demo has zero verified authorities and no judicial passages. Authentic source text and legal support are separate review questions. Missing attribution stays unknown.',
    target: '[data-testid="node-authority_corwin"]',
    view: 'authorities',
    entity: 'authority_corwin',
  },
  {
    title: 'Explore distinct branches',
    body: 'The controller-related and non-controller-related branches represent different contexts to explore. They do not form a universal sequence or establish that a doctrine applies.',
    target: '.branch-grid',
    view: 'decision-path',
    entity: 'cond_controller_status',
  },
  {
    title: 'Change a fictional assumption',
    body: 'After the tour, try the two independent controls or an example preset. What changed lists the affected records. Compare baseline, Undo change and Restore baseline keep the exploration reversible.',
    target: '.scenario-inputs',
    view: 'scenarios',
    entity: 'cond_disclosure_adequacy',
  },
  {
    title: 'Review the gaps before the result',
    body: 'Open Questions records what still needs evidence or legal review. Activity records this visit’s input changes only. Neither is an approved legal audit trail. Finish returns you to where you started.',
    target: '.view-container',
    view: 'open-questions',
  },
];

export function WorkspaceGuide({ close }: { close: () => void }) {
  const { navigate, select, view, selectedId } = useWorkspace();
  const [step, setStep] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [initial] = useState(() => ({ view, selectedId, scrollY: window.scrollY }));
  const current = steps[step];
  const [placement, setPlacement] = useState<'left' | 'right'>('right');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // The opening scene is deliberate navigation; scenario inputs stay unchanged.
    navigate(steps[0].view);
    // Keep the initial scene stable across unrelated workspace renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (view !== current.view) return;
    const target = document.querySelector<HTMLElement>(current.target);
    if (!target) return;
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    target.classList.add('guide-target');
    const bounds = target.getBoundingClientRect();
    setPlacement(bounds.left > window.innerWidth / 2 ? 'left' : 'right');
    headingRef.current?.focus({ preventScroll: true });
    return () => target.classList.remove('guide-target');
  }, [current, view]);

  function move(next: number) {
    const destination = steps[next];
    navigate(destination.view);
    if (destination.entity) select(destination.entity);
    setStep(next);
  }
  function finish() {
    navigate(initial.view);
    select(initial.selectedId);
    close();
    requestAnimationFrame(() => window.scrollTo({ top: initial.scrollY, behavior: 'instant' }));
  }
  return (
    <dialog
      ref={ref}
      className={`workspace-guide guide-${placement}`}
      aria-labelledby="guide-heading"
      aria-describedby="guide-description"
      onClose={finish}
    >
      <div className="guide-heading-row">
        <span className="eyebrow">
          <Compass size={15} /> WORKSPACE TOUR · {step + 1} OF {steps.length}
        </span>
        <button
          className="icon-button"
          aria-label="Close guided tour"
          onClick={() => ref.current?.close()}
        >
          <X size={19} />
        </button>
      </div>
      <h2 id="guide-heading" ref={headingRef} tabIndex={-1}>
        {current.title}
      </h2>
      <p id="guide-description">{current.body}</p>
      <p className="guide-boundary">Hypothetical demo data · attorney review required</p>
      <div className="guide-actions">
        <button className="button" disabled={step === 0} onClick={() => move(step - 1)}>
          <ArrowLeft size={16} /> Back
        </button>
        {step === steps.length - 1 ? (
          <button className="button primary" onClick={() => ref.current?.close()}>
            Finish tour
          </button>
        ) : (
          <button className="button primary" onClick={() => move(step + 1)}>
            Next <ArrowRight size={16} />
          </button>
        )}
      </div>
    </dialog>
  );
}

export function ColorGuide({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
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

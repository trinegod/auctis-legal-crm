import { useEffect, useId, useRef } from 'react';
import { BookOpen, X } from 'lucide-react';
import type { EngineSnapshot } from '../../engine';
import type { Selection } from './inspection-state';
import { roleLabel } from './presentation';
import './source-reader.css';

function supplied(value: string | null | undefined) {
  return value === undefined || value === null || value === '' ? 'Not supplied' : value;
}

export function SourceReader({
  snapshot,
  selection,
  close,
  openerElement,
}: {
  snapshot: EngineSnapshot;
  selection: Selection;
  close: () => void;
  openerElement?: HTMLElement | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closed = useRef(false);
  const headingId = useId();
  const descriptionId = useId();
  const proposition =
    selection.kind === 'proposition' ? snapshot.propositionsById[selection.id] : undefined;
  const requestedMention = selection.origin?.mentionId
    ? snapshot.mentions.find((mention) => mention.id === selection.origin?.mentionId)
    : undefined;
  // Occurrence context is a UI trail, never a new classification of the canonical record.
  const originMention =
    proposition &&
    requestedMention?.propositionId === proposition.qualifiedId &&
    requestedMention.nodeId === selection.origin?.nodeId &&
    snapshot.nodesById[requestedMention.nodeId]
      ? requestedMention
      : undefined;
  const originNode =
    proposition &&
    selection.origin &&
    proposition.nodeIds.includes(selection.origin.nodeId) &&
    (!selection.origin.mentionId || originMention)
      ? snapshot.nodesById[selection.origin.nodeId]
      : undefined;

  useEffect(() => {
    const element = dialog.current;
    opener.current =
      openerElement ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (element && !element.open) element.showModal();
    closeButton.current?.focus({ preventScroll: true });
    return () => {
      if (element?.open) element.close();
      if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, [openerElement]);

  function requestClose() {
    if (closed.current) return;
    closed.current = true;
    dialog.current?.close();
    close();
    if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
  }

  return (
    <dialog
      ref={dialog}
      className="source-reader"
      aria-labelledby={headingId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        requestClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          requestClose();
        }
      }}
    >
      <header className="source-reader-header">
        <div>
          <span className="source-reader-kicker">
            <BookOpen size={15} aria-hidden="true" /> SOURCE READER
          </span>
          <h2 id={headingId}>Supplied source passages</h2>
        </div>
        <button
          ref={closeButton}
          className="source-reader-close"
          aria-label="Close source reader"
          onClick={requestClose}
        >
          <X size={21} aria-hidden="true" />
        </button>
      </header>
      <div className="source-reader-status">
        {proposition && (
          <>
            <strong className="source-reader-short-id" title={proposition.shortId}>
              {proposition.shortId}
            </strong>
            <span>{roleLabel(proposition.role)} · engine classification</span>
            <span
              className={proposition.support_status === 'blocked' ? 'source-reader-blocked' : ''}
            >
              Legal support: {proposition.support_status}
            </span>
          </>
        )}
        <span>Source authenticity: unverified</span>
      </div>
      {proposition &&
        (proposition.role === 'PARTY_ARGUMENT' ||
          proposition.role === 'FACT' ||
          proposition.support_status === 'blocked' ||
          proposition.secondary_dimensions.is_rejected_argument) && (
          <div className="source-reader-persistent-warning">
            {proposition.role === 'PARTY_ARGUMENT' && (
              <span>Party argument, not a court holding.</span>
            )}
            {proposition.support_status === 'blocked' && <span>Blocked for legal support.</span>}
            {proposition.secondary_dimensions.is_rejected_argument && (
              <span>Rejected argument.</span>
            )}
            {proposition.role === 'FACT' && (
              <span>Historical source-case fact, not matter evidence.</span>
            )}
          </div>
        )}
      <div className="source-reader-body" tabIndex={0} aria-label="Source passages and attribution">
        {!proposition ? (
          <div className="source-reader-unavailable">
            <p id={descriptionId}>No proposition is available for this selection.</p>
            <p>Close the reader and select a proposition from the imported result.</p>
          </div>
        ) : (
          <>
            <p id={descriptionId} className="source-reader-description">
              Exact imported fragments · original opinion not attached. Fragments may be incomplete;
              page and offset conventions are unverified.
            </p>
            <div className="source-reader-grid">
              <section className="source-reader-passages" aria-label="Exact supplied fragments">
                {proposition.citations.map((citation, index) => (
                  <figure
                    className="source-reader-fragment"
                    key={`${citation.page}:${citation.char_start}:${index}`}
                  >
                    <figcaption>
                      <strong>
                        Fragment {index + 1} of {proposition.citations.length}
                      </strong>
                      <span>
                        Page {citation.page} · supplied offsets {citation.char_start}–
                        {citation.char_end}
                      </span>
                    </figcaption>
                    <dl
                      className="source-reader-inline-attribution"
                      aria-label={`Attribution for fragment ${index + 1}`}
                    >
                      <div>
                        <dt>Authority (engine)</dt>
                        <dd>{proposition.authority}</dd>
                      </div>
                      <div>
                        <dt>Speaker (engine)</dt>
                        <dd>{supplied(proposition.speaker)}</dd>
                      </div>
                      <div>
                        <dt>Attributed actor</dt>
                        <dd>{supplied(proposition.attributed_actor)}</dd>
                      </div>
                      <div>
                        <dt>Cited authority</dt>
                        <dd>{supplied(proposition.cited_authority)}</dd>
                      </div>
                    </dl>
                    <blockquote data-testid="source-reader-excerpt">{citation.verbatim}</blockquote>
                    <div className="source-reader-fragment-boundary">
                      Supplied fragment · source unverified · not a complete original-source view
                    </div>
                  </figure>
                ))}
                {proposition.citations.length === 0 && (
                  <p className="source-reader-unavailable">
                    No source fragments were supplied for this proposition.
                  </p>
                )}
              </section>

              <aside
                className="source-reader-context"
                aria-label="Supplied attribution and source identity"
              >
                <section className="source-reader-attribution">
                  <span className="source-reader-kicker">ATTRIBUTION AS SUPPLIED</span>
                  <h3>Whose reasoning is this?</h3>
                  <dl>
                    <div>
                      <dt>Authority (engine)</dt>
                      <dd>{proposition.authority}</dd>
                    </div>
                    <div>
                      <dt>Speaker (engine)</dt>
                      <dd>{supplied(proposition.speaker)}</dd>
                    </div>
                    <div>
                      <dt>Attributed actor</dt>
                      <dd>{supplied(proposition.attributed_actor)}</dd>
                    </div>
                    <div>
                      <dt>Cited authority</dt>
                      <dd>{supplied(proposition.cited_authority)}</dd>
                    </div>
                    <div>
                      <dt>Source role (engine)</dt>
                      <dd>{supplied(proposition.source_role)}</dd>
                    </div>
                  </dl>
                  <p>
                    These are engine-supplied labels, not authenticated findings about authorship or
                    legal support.
                  </p>
                </section>

                <section className="source-reader-origin">
                  <h3>Inspection context</h3>
                  {originNode ? (
                    <>
                      <p>{originNode.title}</p>
                      <strong>
                        {originMention
                          ? originMention.category === 'candidate-legal-source'
                            ? 'Candidate mention'
                            : 'Retrieved context mention'
                          : 'Linked condition · no occurrence selected'}
                      </strong>
                      <p>A mention category is not a support assessment.</p>
                    </>
                  ) : (
                    <p>
                      {selection.origin
                        ? 'Origin context unavailable. Showing the canonical proposition.'
                        : 'Canonical proposition · no single condition-level occurrence selected.'}
                    </p>
                  )}
                </section>

                {proposition.review_warnings.length > 0 && (
                  <section className="source-reader-warnings">
                    <h3>Engine review warnings</h3>
                    <ul>
                      {proposition.review_warnings.map((warning, index) => (
                        <li key={index}>{warning}</li>
                      ))}
                    </ul>
                  </section>
                )}

                <details className="source-reader-details" open>
                  <summary>Original source identifiers</summary>
                  <dl>
                    <div>
                      <dt>Qualified proposition ID</dt>
                      <dd>
                        <code>{proposition.qualifiedId}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>Source ID</dt>
                      <dd>
                        <code>{proposition.source_id}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>Case ID</dt>
                      <dd>
                        <code>{proposition.case_id}</code>
                      </dd>
                    </div>
                  </dl>
                </details>

                <details className="source-reader-details">
                  <summary>Engine proposition text</summary>
                  <p>Supplied proposition text, not an authenticated quotation.</p>
                  <p className="source-reader-proposition-text">{proposition.text}</p>
                </details>
              </aside>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}

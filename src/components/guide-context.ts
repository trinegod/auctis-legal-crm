/** Only ephemeral viewport state. No source text, queries or storage are involved. */
export function captureGuideViewport(root: HTMLElement | null) {
  const windowPosition = { x: window.scrollX, y: window.scrollY };
  const selectors = ['.inspector-scroll', '.engine-inspector-body', '.view-container'];
  const panes = selectors.map((selector) => {
    const element = root?.querySelector<HTMLElement>(selector);
    return { selector, top: element?.scrollTop ?? 0, left: element?.scrollLeft ?? 0 };
  });
  return () => {
    for (const pane of panes) {
      const element = root?.querySelector<HTMLElement>(pane.selector);
      if (element) {
        element.scrollTop = pane.top;
        element.scrollLeft = pane.left;
      }
    }
    window.scrollTo({ left: windowPosition.x, top: windowPosition.y, behavior: 'instant' });
  };
}

export function focusGuideReturn(opener: HTMLElement | null, fallback: HTMLElement | null) {
  const target = opener?.isConnected && !opener.closest('[hidden], [inert]') ? opener : fallback;
  if (!target?.isConnected) return;
  target.focus({ preventScroll: true });
  const bounds = target.getBoundingClientRect();
  if (bounds.top < 8 || bounds.bottom > innerHeight - 8)
    target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
}

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WorkspaceProvider } from '../src/state/WorkspaceProvider';
import { App } from '../src/App';
import { fixture } from '../src/data/fixture';
import { formatDate } from '../src/state/formatDate';

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  localStorage.clear();
  history.replaceState({}, '', '/#/workspace');
  window.matchMedia = () => ({
    matches: false,
    media: '',
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  });
});
async function renderWorkspace() {
  const result = render(
    <WorkspaceProvider>
      <App />
    </WorkspaceProvider>,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Explore fictional example' }));
  return result;
}

describe('shared workspace interactions', () => {
  it('shows fixture dates rather than independent UI placeholders', async () => {
    await renderWorkspace();
    expect(
      screen.getByText(
        new RegExp(`Transaction: ${formatDate(fixture.matter.fictionalTransactionDate)}`),
      ),
    ).toBeInTheDocument();
  });
  it('preserves a selected entity through hash navigation', async () => {
    const user = userEvent.setup();
    await renderWorkspace();
    await user.click(screen.getByTestId('node-cond_controller_status'));
    await user.click(
      within(screen.getByRole('navigation')).getByRole('link', { name: 'Decision Path' }),
    );
    await waitFor(() => expect(window.location.hash).toBe('#/decision-path'));
    expect(screen.getByTestId('inspector')).toHaveAttribute(
      'data-entity-id',
      'cond_controller_status',
    );
    expect(screen.getByTestId('node-cond_controller_status')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
  it('keeps missing evidence provenance explicit', async () => {
    const user = userEvent.setup();
    await renderWorkspace();
    const search = screen.getByRole('textbox', { name: 'Find in this demo' });
    await user.type(search, 'Vote record');
    const result = document.querySelector('.search-results')!;
    await user.click(
      within(result as HTMLElement).getByRole('button', { name: /Missing vote record/i }),
    );
    expect(screen.getByTestId('inspector')).toHaveAttribute('data-entity-id', 'evidence_vote');
    expect(within(screen.getByTestId('inspector')).getByText('Source absent')).toBeInTheDocument();
  });
  it('shows incomplete proposition and unvalidated support as independent states', async () => {
    const user = userEvent.setup();
    await renderWorkspace();
    await user.type(
      screen.getByRole('textbox', { name: 'Find in this demo' }),
      'Disclosure needs factual',
    );
    await user.click(
      within(document.querySelector('.search-results')! as HTMLElement).getByRole('button', {
        name: /Disclosure needs factual/,
      }),
    );
    const panel = screen.getByTestId('inspector');
    expect(panel).toHaveAttribute('data-entity-id', 'prop_disclosure');
    expect(within(panel).getByText('Incomplete proposition')).toBeInTheDocument();
    expect(within(panel).getByText('Not validated by a lawyer')).toBeInTheDocument();
    expect(screen.getByTestId('node-prop_disclosure')).toBeInTheDocument();
  });
  it('exposes the role of an opposing argument in its inspector', async () => {
    const user = userEvent.setup();
    await renderWorkspace();
    await user.click(screen.getByTestId('node-arg_disclosure_vulnerability'));
    expect(
      within(screen.getByTestId('inspector')).getByText('Undermining argument'),
    ).toBeInTheDocument();
  });
});

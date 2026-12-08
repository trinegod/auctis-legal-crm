import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  baselineInputs,
  decodePreferences,
  encodePreferences,
  evaluateScenario,
  STORAGE_KEY,
} from '../domain';
import type { ScenarioInputs } from '../domain';
import { entitiesById } from '../data/fixture';
import { WorkspaceContext, readView } from './workspace';
import type { LocalEvent, View } from './workspace';

function restore() {
  try {
    return { ...decodePreferences(localStorage.getItem(STORAGE_KEY)), unavailable: false };
  } catch {
    return { inputs: { ...baselineInputs }, recovered: false, unavailable: true };
  }
}
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(restore);
  const [inputs, setInputs] = useState<ScenarioInputs>(initial.inputs);
  const [view, setView] = useState<View>(readView);
  const [selections, setSelections] = useState(['cond_disclosure_adequacy']);
  const [past, setPast] = useState<ScenarioInputs[]>([]);
  const [events, setEvents] = useState<LocalEvent[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const [storageMessage, setStorageMessage] = useState(
    initial.unavailable
      ? 'Browser storage is unavailable. Changes last for this visit.'
      : initial.recovered
        ? 'Invalid saved preferences were cleared. Baseline restored.'
        : 'Demo preferences saved on this device only.',
  );
  const evaluation = useMemo(() => evaluateScenario(inputs), [inputs]);
  const baseline = useMemo(() => evaluateScenario(baselineInputs), []);
  const selectedId = selections[selections.length - 1];
  useEffect(() => {
    const handler = () => setView(readView());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, encodePreferences(inputs));
    } catch {
      setStorageMessage('Browser storage is unavailable. Changes last for this visit.');
    }
  }, [inputs]);
  function navigate(next: View) {
    window.location.hash = `/${next}`;
    setView(next);
  }
  function select(id: string) {
    if (!entitiesById[id]) return;
    setSelections((previous) =>
      previous[previous.length - 1] === id ? previous : [...previous, id].slice(-100),
    );
    setAnnouncement(`Inspecting ${entitiesById[id].title}.`);
  }
  function apply(next: ScenarioInputs, title: string, remember = true) {
    if (JSON.stringify(next) === JSON.stringify(inputs)) return;
    const nextEvaluation = evaluateScenario(next);
    const affectedIds = Object.keys(nextEvaluation.states).filter(
      (id) => JSON.stringify(nextEvaluation.states[id]) !== JSON.stringify(evaluation.states[id]),
    );
    if (remember) setPast((previous) => [...previous, { ...inputs }].slice(-50));
    setEvents((previous) =>
      [
        {
          id: crypto.randomUUID(),
          time: new Date().toISOString(),
          title,
          before: { ...inputs },
          after: { ...next },
          affectedIds,
        },
        ...previous,
      ].slice(0, 100),
    );
    setInputs({ ...next });
    setAnnouncement(
      `${title}. ${affectedIds.length} reasoning items updated. Assessment remains undetermined.`,
    );
  }
  function undo() {
    const previous = past[past.length - 1];
    if (!previous) return;
    setPast((all) => all.slice(0, -1));
    apply(previous, 'Undid the last fictional input change', false);
  }
  return (
    <WorkspaceContext.Provider
      value={{
        view,
        navigate,
        previewNavigation: (next, id) => {
          window.history.replaceState(window.history.state, '', `#/${next}`);
          setView(next);
          if (id && entitiesById[id]) setSelections((previous) => [...previous.slice(0, -1), id]);
        },
        preserveNavigation: () => {
          const saved = { view, selections: [...selections], hash: window.location.hash };
          return () => {
            window.history.replaceState(
              window.history.state,
              '',
              `${window.location.pathname}${window.location.search}${saved.hash}`,
            );
            setView(saved.view);
            setSelections(saved.selections);
          };
        },
        selectedId,
        select,
        selectBack: () =>
          setSelections((previous) => (previous.length > 1 ? previous.slice(0, -1) : previous)),
        canSelectBack: selections.length > 1,
        inputs,
        updateInputs: apply,
        undo,
        canUndo: past.length > 0,
        reset: () => apply({ ...baselineInputs }, 'Restored baseline'),
        evaluation,
        baseline,
        events,
        storageMessage,
        announcement,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

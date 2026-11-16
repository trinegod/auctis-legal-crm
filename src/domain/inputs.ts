import { deepFreeze, type ScenarioInputs } from './schema';

export const baselineInputs: Readonly<ScenarioInputs> = deepFreeze({
  controllerStatus: 'unknown',
  materialDisclosureEvidence: 'unknown',
});

export const inputLabels = {
  controllerStatus: {
    unknown: 'Controller status unresolved',
    assumed_controller: 'Assume controller for exploration',
    assumed_noncontroller: 'Assume non-controller for exploration',
  },
  materialDisclosureEvidence: {
    unknown: 'Disclosure evidence unknown',
    synthetic_adverse: 'Fictional adverse disclosure evidence',
    synthetic_complete: 'Fictional complete disclosure packet',
  },
} as const;

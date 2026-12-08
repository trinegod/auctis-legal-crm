import type { GuideStep } from './WorkspaceGuide';

export const fictionalGuideSteps: readonly GuideStep[] = [
  {
    id: 'question',
    title: 'Start with the question',
    target: '[data-guide="question"]',
    body: 'This is a fictional acquisition. The question organizes the workspace; Undetermined means important facts or legal review are still missing. The guide changes only your view, not your scenario inputs.',
  },
  {
    id: 'condition',
    title: 'Follow a condition',
    target: '[data-guide="decision-condition"]',
    body: 'Decision Path keeps the controller and non-controller branches distinct. Disclosure adequacy is selected for this example. Its written status stays separate from whether a branch can be explored.',
  },
  {
    id: 'inspector',
    title: 'Read why it matters',
    target: '[data-guide="inspector"]',
    body: 'The inspector follows your selection. Read the current assessment, why it matters, and linked reasoning. Supporting and undermining describe an argument’s role, not whether it is legally correct.',
  },
  {
    id: 'source',
    title: 'Check what the source provides',
    target: '[data-guide="source-concepts"]',
    body: 'These are authority concepts, with no judicial passages supplied and zero verified authorities. Source authenticity and legal support require separate review. Missing text stays missing.',
  },
  {
    id: 'gaps',
    title: 'Keep unresolved questions visible',
    target: '[data-guide="open-questions"]',
    body: 'Open Questions keeps missing facts and review needs in view. Exploring a fictional assumption does not supply evidence or close these gaps. Scenario Lab is available separately for reversible comparisons.',
  },
  {
    id: 'return',
    title: 'Return with your context intact',
    target: '[data-guide="question"]',
    body: 'You are back at your starting view and selection. Your earlier inspection history and scenario inputs are preserved. Finish or skip at any time, and replay this guide from Help.',
  },
];

export function importedGuideSteps(hasProposition: boolean): readonly GuideStep[] {
  return [
    {
      id: 'question',
      title: 'Orient to the saved result',
      target: '[data-guide="question"]',
      body: 'This is previously generated output, held in browser memory. Loading checks its structure and references; it does not run Python, authenticate a source, or resolve the legal question.',
    },
    {
      id: 'condition',
      title: 'Follow the supplied conditions',
      target: '[data-guide="decision-condition"]',
      body: 'Decision Path shows the supplied investigation order and prerequisites. Select a condition to inspect it. An active workflow is not a satisfied condition or a legal conclusion.',
    },
    {
      id: 'inspector',
      title: 'Separate the review questions',
      target: '[data-guide="inspector"]',
      body: 'The inspector separates the legal answer, factual assessment, support status and source authenticity. Candidate propositions and retrieved context are different occurrence categories; neither means verified support.',
    },
    {
      id: 'source',
      title: hasProposition ? 'Inspect the source and attribution' : 'Recognize an absent source',
      target: hasProposition
        ? '[data-guide="source-reader-entry"]'
        : '[data-guide="source-library"]',
      body: hasProposition
        ? 'A proposition from this result is selected. Choose Read to inspect its exact supplied fragments, page and offset fields, and separate attribution labels. Close the reader to continue; the original opinion remains unverified.'
        : 'No propositions or source passages were supplied in this result. The library keeps that absence visible. Nothing is inferred or substituted to fill the gap.',
    },
    {
      id: 'gaps',
      title: 'See which records are still missing',
      target: '[data-guide="missing-records"]',
      body: 'These are requests for factual material, not documents on file. Selecting or reading a request does not satisfy it. Source-case facts do not become facts of this matter.',
    },
    {
      id: 'return',
      title: 'Return without losing your place',
      target: '[data-guide="question"]',
      body: 'Your starting view, selection, filters and inspection history are restored. Finish here, or replay the guide from Help. The imported result remains read-only and clears from browser memory on refresh.',
    },
  ];
}

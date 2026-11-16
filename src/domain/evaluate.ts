import { entitiesById, fixture, questionIds } from '../data/fixture';
import { baselineInputs, inputLabels } from './inputs';
import {
  ScenarioInputsSchema,
  type Assessment,
  type DisplayEntity,
  type DisplayState,
  type ScenarioInputs,
} from './schema';

export interface ScenarioChange {
  id: string;
  field: keyof ScenarioInputs;
  title: string;
  before: string;
  after: string;
  explanation: string;
  affectedIds: string[];
}
export interface ScenarioEvaluation {
  inputs: ScenarioInputs;
  states: Record<string, DisplayState>;
  assessment: Pick<Assessment, 'headline' | 'status' | 'explanation' | 'unresolvedReasonIds'>;
  impactedIds: string[];
  openQuestionIds: string[];
  changes: ScenarioChange[];
}

function defaultState(entity: DisplayEntity): DisplayState {
  switch (entity.kind) {
    case 'authority':
      return { label: 'Source unverified', tone: 'amber', explanation: entity.explanation };
    case 'passage':
      return { label: 'No source passage', tone: 'amber', explanation: entity.explanation };
    case 'proposition':
      return { label: 'Support unreviewed', tone: 'amber', explanation: entity.explanation };
    case 'condition':
      return { label: 'Unresolved', tone: 'amber', explanation: entity.explanation };
    case 'open-question':
      return { label: 'Open question', tone: 'amber', explanation: entity.explanation };
    case 'evidence':
      return {
        label: entity.factStatus === 'missing' ? 'Evidence absent' : 'Synthetic premise',
        tone: 'neutral',
        explanation: entity.explanation,
      };
    case 'argument':
      return {
        label: entity.stance === 'supports' ? 'Supporting hypothesis' : 'Unresolved concern',
        tone: entity.stance === 'supports' ? 'green' : 'amber',
        explanation: entity.explanation,
      };
    default:
      return { label: 'Illustrative', tone: 'neutral', explanation: entity.explanation };
  }
}

/** These rules demonstrate conditional navigation only; they are not authoritative legal rules. */
function derive(inputs: ScenarioInputs): Omit<ScenarioEvaluation, 'impactedIds' | 'changes'> {
  const states: Record<string, DisplayState> = Object.fromEntries(
    Object.values(entitiesById).map((entity) => [entity.id, defaultState(entity)]),
  );
  const set = (id: string, label: string, tone: DisplayState['tone'], explanation: string) => {
    states[id] = { label, tone, explanation };
  };
  const controller = inputs.controllerStatus;
  const disclosure = inputs.materialDisclosureEvidence;

  if (controller === 'unknown') {
    set(
      'cond_controller_status',
      'Unresolved',
      'amber',
      'Controller status is unknown. Neither conceptual branch has established applicability; authentic ownership and influence evidence is missing.',
    );
    set(
      'branch_mfw_review',
      'Applicability unresolved',
      'amber',
      'Controller status is unknown. This separate controller-focused branch is pending review of its applicability and current law.',
    );
    set(
      'branch_corwin_candidate',
      'Applicability unresolved',
      'amber',
      'Controller status is unknown. The non-controller-focused branch cannot be assumed applicable.',
    );
  } else if (controller === 'assumed_controller') {
    set(
      'cond_controller_status',
      'Controller assumed',
      'blue',
      'A controller is assumed solely for this fictional scenario. Actual controller status remains an open factual and legal question.',
    );
    set(
      'branch_mfw_review',
      'Available for review',
      'blue',
      'The fictional controller assumption opens this branch for attorney evaluation. Committee independence, process, timing, voting conditions, and applicable law remain unreviewed.',
    );
    set(
      'branch_corwin_candidate',
      'Outside this scenario',
      'neutral',
      'This bounded demonstration parks the non-controller-focused branch under the fictional controller assumption. This UI choice is not a definitive statement of doctrine.',
    );
  } else {
    set(
      'cond_controller_status',
      'Non-controller assumed',
      'blue',
      'Non-controller status is assumed solely for this fictional scenario. The assumption does not verify the actual ownership or influence record.',
    );
    set(
      'branch_mfw_review',
      'Outside this scenario',
      'neutral',
      'This bounded demonstration parks the controller-focused branch under the fictional non-controller assumption. MFW is not treated as a mandatory prior step for Corwin.',
    );
    set(
      'branch_corwin_candidate',
      'Available for review',
      'blue',
      'The fictional non-controller assumption opens this branch for attorney evaluation. Disclosure, voting context, legal applicability, and current law still require review.',
    );
  }
  if (controller !== 'unknown') {
    set(
      'evidence_controller',
      'Fictional assumption',
      'blue',
      `${inputLabels.controllerStatus[controller]}. This is an interface assumption, not a verified transaction fact.`,
    );
    set(
      'arg_controller_ambiguity',
      'Assumption-dependent',
      'amber',
      'The scenario chooses a branch using an invented control assumption. The original factual uncertainty and the need for human legal evaluation persist.',
    );
    set(
      'question_controller',
      'Assumed, still unverified',
      'amber',
      'The scenario supplies a fictional assumption. Authentic records and a qualified human determination are still needed to answer the actual control question.',
    );
    set(
      'prop_branch_applicability',
      'Assumption-dependent',
      'amber',
      'This scenario opens one conceptual route using a fictional control assumption. Legal support remains unvalidated and the proposition is incomplete.',
    );
  }

  if (disclosure === 'unknown') {
    set(
      'cond_disclosure_adequacy',
      'Unresolved',
      'amber',
      'Material disclosure evidence is unknown. The record does not establish what was disclosed, its legal adequacy, or any doctrine’s applicability.',
    );
    set(
      'arg_disclosure_vulnerability',
      'Potential concern',
      'amber',
      'No omission is established. The incomplete synthetic record leaves advisor-related disclosure questions unresolved.',
    );
    set(
      'arg_disclosure_completeness',
      'Premise missing',
      'neutral',
      'No complete disclosure packet is assumed in the baseline. This supporting hypothesis lacks its fictional factual premise.',
    );
  } else if (disclosure === 'synthetic_adverse') {
    set(
      'cond_disclosure_adequacy',
      'Fictional concern raised',
      'coral',
      'The scenario assumes adverse advisor-disclosure evidence. This changes the reason for concern, without establishing an actual omission, materiality, or a legal outcome.',
    );
    set(
      'arg_disclosure_vulnerability',
      'Concern strengthened',
      'coral',
      'The invented adverse disclosure premise strengthens this challenge inside the demonstration. Authentic evidence and attorney review are still absent.',
    );
    set(
      'arg_disclosure_completeness',
      'Premise challenged',
      'coral',
      'The fictional adverse premise challenges an assumption of completeness. Neither supporting nor opposing legal reasoning has been validated.',
    );
    set(
      'question_missing_disclosure',
      'Concern needs review',
      'coral',
      'Investigate the invented advisor-disclosure concern: what was omitted, what was disclosed, and what may be material in context? No authentic record answers those questions.',
    );
    set(
      'evidence_disclosure',
      'Fictional adverse input',
      'coral',
      'Synthetic scenario assumption: advisor-related adverse disclosure evidence has emerged. No actual document or court finding is being represented.',
    );
    set(
      'prop_disclosure',
      'Concern needs review',
      'coral',
      'The adverse fictional input creates a more specific factual review question. It does not authenticate a source or validate legal support.',
    );
  } else {
    set(
      'cond_disclosure_adequacy',
      'Complete packet assumed',
      'blue',
      'The scenario assumes a complete fictional packet. Legal adequacy, materiality, actual completeness, and applicable doctrine are still unreviewed.',
    );
    set(
      'arg_disclosure_vulnerability',
      'Concern not established',
      'neutral',
      'No adverse premise is selected in this scenario. This does not prove the absence of omissions or resolve the legal disclosure question.',
    );
    set(
      'arg_disclosure_completeness',
      'Fictional premise supplied',
      'green',
      'A complete fictional packet is assumed. This supports exploring the hypothesis, while leaving its actual truth and legal significance unreviewed.',
    );
    set(
      'question_missing_disclosure',
      'Legal adequacy unreviewed',
      'amber',
      'The fictional packet assumption does not establish that all legally material information was disclosed. Authentic records and qualified practitioner review remain necessary.',
    );
    set(
      'evidence_disclosure',
      'Fictional complete packet',
      'blue',
      'Synthetic scenario assumption: a complete disclosure packet exists. No actual packet is attached, authenticated, or reviewed for legal adequacy.',
    );
    set(
      'prop_disclosure',
      'Adequacy still unreviewed',
      'amber',
      'Packet completeness is assumed, but legal support for the disclosure proposition remains unvalidated.',
    );
  }

  // Disclosure does not change the controller-focused branch in this bounded model.
  if (disclosure !== 'unknown' && controller !== 'assumed_controller') {
    const branch = states.branch_corwin_candidate!;
    set(
      'branch_corwin_candidate',
      branch.label,
      branch.tone,
      `${branch.explanation} ${disclosure === 'synthetic_adverse' ? 'The fictional adverse disclosure input raises an additional unresolved concern.' : 'A complete fictional packet is assumed; legal adequacy and the vote record remain unresolved.'}`,
    );
  }

  const unresolvedReasonIds = [
    controller === 'unknown' ? 'cond_controller_status' : 'question_controller',
    disclosure === 'synthetic_complete'
      ? 'question_missing_disclosure'
      : 'cond_disclosure_adequacy',
    'cond_stockholder_vote',
    ...(controller === 'assumed_controller'
      ? ['cond_committee_independence', 'cond_dual_protections']
      : []),
    'question_rule_validity',
  ];
  const controlReason =
    controller === 'unknown'
      ? 'Controller status remains unresolved.'
      : controller === 'assumed_controller'
        ? 'A fictional controller assumption opens the MFW-related branch for review; committee and process conditions remain unresolved.'
        : 'A fictional non-controller assumption opens the Corwin-related branch for review.';
  const disclosureReason =
    disclosure === 'unknown'
      ? 'Material disclosure evidence remains unknown.'
      : disclosure === 'synthetic_adverse'
        ? 'Fictional adverse disclosure evidence raises a specific concern.'
        : 'A complete fictional disclosure packet is assumed, but legal adequacy remains unreviewed.';
  const assessment: ScenarioEvaluation['assessment'] = {
    status: 'undetermined',
    headline: 'Undetermined — material conditions remain unresolved',
    explanation: `${controlReason} ${disclosureReason} The vote record and applicable law remain unreviewed. No scenario establishes a standard of review or that a doctrine applies.`,
    unresolvedReasonIds,
  };
  set(fixture.assessment.id, 'Undetermined', 'amber', assessment.explanation);
  return { inputs: { ...inputs }, states, assessment, openQuestionIds: [...questionIds] };
}

function changedIds(
  before: Record<string, DisplayState>,
  after: Record<string, DisplayState>,
): string[] {
  return Object.keys(after).filter(
    (id) => JSON.stringify(before[id]) !== JSON.stringify(after[id]),
  );
}

/** Pure, validated, deterministic, offline; never calls a model or legal service. */
export function evaluateScenario(input: ScenarioInputs): ScenarioEvaluation {
  const inputs = ScenarioInputsSchema.parse(input);
  const baseline = derive(baselineInputs);
  const current = derive(inputs);
  const changes: ScenarioChange[] = [];
  for (const field of ['controllerStatus', 'materialDisclosureEvidence'] as const) {
    if (inputs[field] !== baselineInputs[field]) {
      const withoutChange = derive({ ...inputs, [field]: baselineInputs[field] });
      const before =
        field === 'controllerStatus'
          ? inputLabels.controllerStatus[baselineInputs.controllerStatus]
          : inputLabels.materialDisclosureEvidence[baselineInputs.materialDisclosureEvidence];
      const after =
        field === 'controllerStatus'
          ? inputLabels.controllerStatus[inputs.controllerStatus]
          : inputLabels.materialDisclosureEvidence[inputs.materialDisclosureEvidence];
      changes.push({
        id:
          field === 'controllerStatus' ? 'change_controller_status' : 'change_disclosure_evidence',
        field,
        title:
          field === 'controllerStatus'
            ? 'Controller assumption changed'
            : 'Disclosure evidence changed',
        before,
        after,
        explanation:
          field === 'controllerStatus'
            ? 'Changes the conceptual branch available for exploration. Actual control and legal applicability remain unverified.'
            : 'Changes the disclosure premise and connected arguments. It does not establish legal adequacy or a final result.',
        affectedIds: changedIds(withoutChange.states, current.states),
      });
    }
  }
  return { ...current, impactedIds: changedIds(baseline.states, current.states), changes };
}

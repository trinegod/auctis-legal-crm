import type { View } from './workspace';
export function entityView(id: string): View {
  if (id.startsWith('authority_') || id.startsWith('passage_')) return 'authorities';
  if (id.startsWith('arg_')) return 'arguments';
  if (id.startsWith('question_') && id !== 'question_standard_review') return 'open-questions';
  if (
    id.startsWith('branch_') ||
    id === 'cond_committee_independence' ||
    id === 'cond_dual_protections'
  )
    return 'decision-path';
  return 'workspace';
}

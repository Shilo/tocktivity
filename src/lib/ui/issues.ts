/** Says in the language shown what the data layer refused, and why. The words load with the other screens. */
import { t } from 'whisper-i18n/svelte';
import { areaWordsReady } from '$lib/i18n';
import type { IneligibleReason, Issue, IssuePlace } from '$lib/domain/types';

function place(at: IssuePlace): string {
  const { kind, id = '', line } = at;
  return line ? t('place.line', { id, line }) : t(`place.${kind}`, { id });
}

export function issueText(issue: Issue): string {
  if (!areaWordsReady()) return t('error.refused');
  const problem = t(`issue.${issue.code}`, issue.vars);
  return issue.at ? t('place.problem', { place: place(issue.at), problem }) : problem;
}

export function issuesText(issues: readonly Issue[]): string {
  return issues.map(issueText).join(' ');
}

export function ineligibleText(reasons: Partial<Record<IneligibleReason, number>>): string {
  if (!areaWordsReady()) return t('error.refused');
  return (Object.entries(reasons) as [IneligibleReason, number][]).map(([why, count]) => t(`ineligible.${why}`, { count })).join(' ');
}

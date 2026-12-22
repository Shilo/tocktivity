/** Says in the language shown what the data layer refused, and why. It needs the words of `area-words.ts`. */
import { formatDate, t } from 'whisper-i18n/svelte';
import { sentences } from '$lib/i18n';
import type { IneligibleReason, Issue, IssuePlace } from '$lib/domain/types';

function place(at: IssuePlace): string {
  const { kind, id = '', line } = at;
  return line ? t('place.line', { id, line }) : t(`place.${kind}`, { id });
}

export function issueText(issue: Issue): string {
  const { date } = issue.vars ?? {};
  const problem = t(`issue.${issue.code}`, date === undefined ? issue.vars : { ...issue.vars, date: formatDate(new Date(`${date}T12:00:00`), { dateStyle: 'medium' }) });
  return issue.at ? t('place.problem', { place: place(issue.at), problem }) : problem;
}

export function issuesText(issues: readonly Issue[]): string {
  return sentences(...issues.map(issueText));
}

export function ineligibleText(reasons: Partial<Record<IneligibleReason, number>>): string {
  return sentences(...(Object.entries(reasons) as [IneligibleReason, number][]).map(([why, count]) => t(`ineligible.${why}`, { count })));
}

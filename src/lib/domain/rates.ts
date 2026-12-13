// Rate resolution (D9, R7): project rate → client rate → none. Pure.

import { isMoney } from './money';
import type { Minor, RateSource } from './types';

export interface ResolvedRate {
  rate: Minor | null;
  rateSource: RateSource;
}

type HasRate = { rate: Minor | null } | null | undefined;

/** The default that applies to new work for this client and project. */
export function resolveRate(project: HasRate, client: HasRate): ResolvedRate {
  if (project && project.rate !== null) return { rate: project.rate, rateSource: 'project' };
  if (client && client.rate !== null) return { rate: client.rate, rateSource: 'client' };
  return { rate: null, rateSource: 'none' };
}

/**
 * The rate an entry keeps after it moves to another client or project. A rate set by hand stays;
 * anything else is resolved again from the new defaults.
 */
export function reresolveRate(
  current: ResolvedRate,
  project: HasRate,
  client: HasRate,
): ResolvedRate {
  if (current.rateSource === 'manual') return { rate: current.rate, rateSource: 'manual' };
  return resolveRate(project, client);
}

/**
 * The rate an unrated entry takes when it is put on a draft: the current default, else the fallback the
 * builder asked for (written as 'manual'), else null (the draft is invalid).
 */
export function rateForDraft(
  entry: ResolvedRate,
  project: HasRate,
  client: HasRate,
  fallback: Minor | undefined,
): ResolvedRate | null {
  if (entry.rate !== null) return { rate: entry.rate, rateSource: entry.rateSource };
  const def = resolveRate(project, client);
  if (def.rate !== null) return def;
  if (fallback !== undefined) return { rate: fallback, rateSource: 'manual' };
  return null;
}

/** A rate shares the cap of every stored amount (MAX_MINOR). */
export function isValidRate(rate: unknown): rate is Minor {
  return isMoney(rate);
}

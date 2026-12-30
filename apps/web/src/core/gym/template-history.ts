import type { WorkoutSession, WorkoutTemplate } from '@branz/contracts';
import { sessionTimestamp } from './session-calendar';

export interface TemplateHistorySummary {
  readonly templateId: string;
  readonly completedCount: number;
  readonly lastCompletedAt: string | null;
}

function isLaterSession(
  candidate: WorkoutSession,
  current: WorkoutSession,
): boolean {
  const candidateTime = Date.parse(sessionTimestamp(candidate));
  const currentTime = Date.parse(sessionTimestamp(current));
  if (candidateTime !== currentTime) {
    return candidateTime > currentTime;
  }
  return candidate.id > current.id;
}

export function summarizeTemplateHistory(
  templates: readonly WorkoutTemplate[],
  sessions: readonly WorkoutSession[],
): ReadonlyMap<string, TemplateHistorySummary> {
  const templateIds = new Set(templates.map((template) => template.id));
  const entries = new Map<
    string,
    {
      completedCount: number;
      latestSession: WorkoutSession | null;
    }
  >();

  for (const template of templates) {
    entries.set(template.id, { completedCount: 0, latestSession: null });
  }

  for (const session of sessions) {
    if (
      session.status !== 'completed' ||
      session.templateId === null ||
      !templateIds.has(session.templateId)
    ) {
      continue;
    }

    const entry = entries.get(session.templateId)!;
    entry.completedCount += 1;
    if (
      entry.latestSession === null ||
      isLaterSession(session, entry.latestSession)
    ) {
      entry.latestSession = session;
    }
  }

  const summaries = new Map<string, TemplateHistorySummary>();
  for (const template of templates) {
    const entry = entries.get(template.id)!;
    summaries.set(template.id, {
      templateId: template.id,
      completedCount: entry.completedCount,
      lastCompletedAt:
        entry.latestSession === null
          ? null
          : sessionTimestamp(entry.latestSession),
    });
  }
  return summaries;
}

interface SuggestionCandidate {
  readonly template: WorkoutTemplate;
  readonly summary: TemplateHistorySummary | undefined;
}

function isMoreOverdue(
  candidate: SuggestionCandidate,
  current: SuggestionCandidate,
): boolean {
  const candidateSummary = candidate.summary;
  const currentSummary = current.summary;
  const candidateCount = candidateSummary?.completedCount ?? 0;
  const currentCount = currentSummary?.completedCount ?? 0;
  const candidateNeverDone = candidateCount === 0;
  const currentNeverDone = currentCount === 0;

  if (candidateNeverDone !== currentNeverDone) {
    return candidateNeverDone;
  }
  if (candidateNeverDone) {
    return false;
  }

  const candidateTime = Date.parse(candidateSummary?.lastCompletedAt ?? '');
  const currentTime = Date.parse(currentSummary?.lastCompletedAt ?? '');
  if (candidateTime !== currentTime) {
    return candidateTime < currentTime;
  }
  return candidateCount < currentCount;
}

export function suggestNextTemplate(
  templates: readonly WorkoutTemplate[],
  summaries: ReadonlyMap<string, TemplateHistorySummary>,
): string | null {
  if (templates.length < 2) {
    return null;
  }

  const candidates = templates.map((template): SuggestionCandidate => ({
    template,
    summary: summaries.get(template.id),
  }));
  if (
    candidates.every(
      (candidate) => (candidate.summary?.completedCount ?? 0) === 0,
    )
  ) {
    return null;
  }

  let suggested = candidates[0]!;
  for (const candidate of candidates.slice(1)) {
    if (isMoreOverdue(candidate, suggested)) {
      suggested = candidate;
    }
  }
  return suggested.template.id;
}

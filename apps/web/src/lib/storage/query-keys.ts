export const gymKeys = {
  all: ['gym'] as const,
  exercises: ['gym', 'exercises'] as const,
  templates: ['gym', 'templates'] as const,
  activeSession: ['gym', 'active-session'] as const,
  completedSessions: ['gym', 'completed-sessions'] as const,
  lastPerformance: ['gym', 'last-performance'] as const,
} as const;

export const gymKeys = {
  all: ['gym'] as const,
  exercises: ['gym', 'exercises'] as const,
  templates: ['gym', 'templates'] as const,
  workoutTemplate: (id: string) => ['gym', 'templates', id] as const,
  activeSession: ['gym', 'active-session'] as const,
  completedSessions: ['gym', 'completed-sessions'] as const,
  lastPerformance: ['gym', 'last-performance'] as const,
  lastPerformanceFor: (exerciseId: string) =>
    ['gym', 'last-performance', exerciseId] as const,
} as const;

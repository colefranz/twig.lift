'use client';

import { useState, type ReactNode } from 'react';
import {
  initialEditTemplateState,
  resolveEditTemplateState,
  type EditTemplateState,
} from '../../core/gym/edit-template-state';
import { useExercises, useWorkoutTemplate } from '../../hooks/useGymQueries';
import { useStorageState } from '../../lib/storage/storage-context';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { WorkoutBuilderForm } from './WorkoutBuilderForm';

export interface WorkoutBuilderProps {
  readonly templateId?: string | null;
  readonly renderPage: RenderPage;
}

export function WorkoutBuilder({
  templateId,
  renderPage,
}: WorkoutBuilderProps) {
  const storageState = useStorageState();
  const isEdit = templateId !== undefined;
  const editId = typeof templateId === 'string' ? templateId.trim() : '';

  if (storageState.status === 'loading') {
    return renderPage({
      content: <LoadingState label="Loading workout builder" />,
    });
  }

  if (storageState.status === 'error') {
    return renderPage({
      content: (
        <ErrorPanel
          message={storageState.message}
          onRetry={() => window.location.reload()}
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  if (isEdit && editId.length === 0) {
    return renderPage({
      content: <WorkoutNotFoundPanel />,
    });
  }

  if (isEdit) {
    return (
      <EditWorkoutBuilder
        key={editId}
        templateId={editId}
        renderPage={renderPage}
      />
    );
  }

  return <CreateWorkoutBuilder renderPage={renderPage} />;
}

function WorkoutNotFoundPanel() {
  return (
    <ErrorPanel
      severity="warning"
      message="Workout not found."
      description="This workout may have been deleted, or the link is invalid."
      back={{ href: '/home', label: 'Back to home' }}
    />
  );
}

function exercisesQueryFallback(
  query: ReturnType<typeof useExercises>,
): ReactNode {
  if (query.isPending) {
    return <LoadingState label="Loading workout builder" />;
  }

  if (query.isError && query.data === undefined) {
    return (
      <ErrorPanel
        message="Exercises could not be loaded."
        onRetry={() => {
          void query.refetch();
        }}
        back={{ href: '/home', label: 'Back to home' }}
      />
    );
  }

  return null;
}

function CreateWorkoutBuilder({
  renderPage,
}: {
  readonly renderPage: RenderPage;
}) {
  const exercisesQuery = useExercises();
  const fallback = exercisesQueryFallback(exercisesQuery);

  if (fallback) {
    return renderPage({ content: fallback });
  }

  return (
    <WorkoutBuilderForm
      template={null}
      exercises={exercisesQuery.data ?? []}
      renderPage={renderPage}
    />
  );
}

function EditWorkoutBuilder({
  templateId,
  renderPage,
}: {
  readonly templateId: string;
  readonly renderPage: RenderPage;
}) {
  const templateQuery = useWorkoutTemplate(templateId);
  const exercisesQuery = useExercises();
  const [editTemplateState, setEditTemplateState] = useState<EditTemplateState>(
    initialEditTemplateState,
  );
  const resolvedTemplateState = resolveEditTemplateState(editTemplateState, {
    data: templateQuery.data,
    isSuccess: templateQuery.isSuccess,
    isError: templateQuery.isError,
    isFetching: templateQuery.isFetching,
    isFetchedAfterMount: templateQuery.isFetchedAfterMount,
  });

  if (resolvedTemplateState !== editTemplateState) {
    setEditTemplateState(resolvedTemplateState);
  }

  if (resolvedTemplateState.status === 'loading') {
    return renderPage({
      content: <LoadingState label="Loading workout builder" />,
    });
  }

  if (resolvedTemplateState.status === 'error') {
    return renderPage({
      content: (
        <ErrorPanel
          message="Workout could not be loaded."
          onRetry={() => {
            void templateQuery.refetch();
          }}
          back={{ href: '/home', label: 'Back to home' }}
        />
      ),
    });
  }

  if (resolvedTemplateState.status === 'not-found') {
    return renderPage({
      content: <WorkoutNotFoundPanel />,
    });
  }

  const fallback = exercisesQueryFallback(exercisesQuery);
  if (fallback) {
    return renderPage({ content: fallback });
  }

  const { template } = resolvedTemplateState;

  return (
    <WorkoutBuilderForm
      key={template.id}
      template={template}
      exercises={exercisesQuery.data ?? []}
      renderPage={renderPage}
    />
  );
}

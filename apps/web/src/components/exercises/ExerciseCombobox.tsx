'use client';

import type { ExerciseRecord } from '@branz/contracts';
import {
  Autocomplete,
  Box,
  Chip,
  InputAdornment,
  TextField,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMemo, useState, type SyntheticEvent } from 'react';
import {
  buildExerciseOptions,
  isExerciseOptionDisabled,
  type ExerciseOption,
} from '../../core/gym/exercise-options';
import { AddIcon } from '../AppIcons';

export interface ExerciseComboboxProps {
  readonly label: string;
  readonly exercises: readonly ExerciseRecord[];
  readonly selectedExerciseIds: readonly string[];
  readonly onSelectExercise: (exercise: ExerciseRecord) => void;
  readonly onCreateExercise: (name: string) => Promise<ExerciseRecord>;
  readonly placeholder?: string;
  readonly loading?: boolean;
  readonly error?: string | null;
  readonly disabled?: boolean;
}

export function ExerciseCombobox({
  label,
  exercises,
  selectedExerciseIds,
  onSelectExercise,
  onCreateExercise,
  placeholder,
  loading = false,
  error = null,
  disabled = false,
}: ExerciseComboboxProps) {
  const [inputValue, setInputValue] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const baseOptions = useMemo(
    () => buildExerciseOptions(exercises, selectedExerciseIds, ''),
    [exercises, selectedExerciseIds],
  );
  const helperText = error ?? createError;

  const selectOption = async (option: ExerciseOption) => {
    if (creating || isExerciseOptionDisabled(option)) {
      return;
    }
    if (option.type === 'exercise') {
      onSelectExercise(option.exercise);
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const exercise = await onCreateExercise(option.name);
      onSelectExercise(exercise);
    } catch {
      setCreateError('Could not add this exercise.');
      setInputValue(option.name);
    } finally {
      setCreating(false);
    }
  };

  const handleChange = (
    _event: SyntheticEvent,
    option: ExerciseOption | null,
  ) => {
    if (!option) {
      return;
    }
    setCreateError(null);
    setInputValue('');
    void selectOption(option);
  };

  return (
    <Autocomplete<ExerciseOption, false, false, false>
      fullWidth
      openOnFocus
      clearOnBlur
      freeSolo={false}
      disabled={disabled || creating}
      loading={loading || creating}
      loadingText={creating ? 'Creating exercise…' : 'Loading exercises…'}
      noOptionsText="No matching exercises"
      options={baseOptions}
      value={null}
      inputValue={inputValue}
      filterOptions={(_options, state) =>
        buildExerciseOptions(exercises, selectedExerciseIds, state.inputValue)
      }
      getOptionLabel={(option) => option.label}
      getOptionKey={(option) => option.key}
      getOptionDisabled={isExerciseOptionDisabled}
      isOptionEqualToValue={(option, value) => option.key === value.key}
      onChange={handleChange}
      onInputChange={(_event, value, reason) => {
        if (reason === 'input') {
          setCreateError(null);
          setInputValue(value);
          return;
        }
        setInputValue('');
      }}
      renderOption={(props, option) => {
        const { key, ...optionProps } = props;
        return (
          <Box
            component="li"
            key={key}
            {...optionProps}
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              color: option.type === 'create' ? 'primary.main' : undefined,
            }}
          >
            <span>{option.label}</span>
            {option.type === 'exercise' && option.added ? (
              <Chip label="Added" size="small" variant="outlined" />
            ) : null}
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={placeholder}
          error={Boolean(helperText)}
          helperText={helperText}
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              startAdornment: (
                <>
                  <InputAdornment
                    position="start"
                    sx={{ color: 'primary.main' }}
                  >
                    <AddIcon fontSize="small" />
                  </InputAdornment>
                  {params.slotProps.input.startAdornment}
                </>
              ),
            },
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              backgroundColor: (theme) =>
                alpha(theme.palette.primary.main, 0.06),
              '& .MuiOutlinedInput-notchedOutline': {
                borderStyle: 'dashed',
                borderColor: (theme) =>
                  alpha(theme.palette.primary.main, 0.5),
              },
              '&:hover .MuiOutlinedInput-notchedOutline': {
                borderColor: 'primary.main',
              },
            },
          }}
        />
      )}
    />
  );
}

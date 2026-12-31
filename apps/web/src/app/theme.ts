import {
  createTheme,
  darken,
  lighten,
  type PaletteColor,
} from '@mui/material/styles';
import { themeBackground, themeColors } from '../lib/theme-colors';

export { themeBackground };

const paletteColor = (main: string): PaletteColor => ({
  main,
  light: lighten(main, 0.2),
  dark: darken(main, 0.2),
  contrastText: themeColors.canvas,
});

const inputAccent = (main: string) => ({
  '&:hover .MuiOutlinedInput-notchedOutline': {
    borderColor: main,
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: main,
    borderWidth: 1.5,
  },
});

const containedButtonHover = (dark: string) => ({
  '&:hover': {
    backgroundColor: dark,
  },
});

export const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      ...themeColors.primary,
      contrastText: themeColors.ink,
    },
    secondary: {
      ...themeColors.secondary,
      contrastText: themeColors.canvas,
    },
    success: paletteColor(themeColors.success),
    warning: paletteColor(themeColors.warning),
    info: paletteColor(themeColors.info),
    error: paletteColor(themeColors.error),
    background: {
      default: themeColors.canvas,
      paper: themeColors.surface,
    },
    text: {
      primary: themeColors.ink,
      secondary: themeColors.inkMuted,
    },
    divider: themeColors.border,
  },

  shape: {
    borderRadius: 14,
  },

  typography: {
    fontFamily:
      'var(--app-font-face), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    h4: {
      fontWeight: 700,
      color: themeColors.ink,
    },
    h5: {
      fontWeight: 700,
      color: themeColors.ink,
    },
    h6: {
      fontWeight: 600,
      color: themeColors.ink,
    },
    subtitle1: {
      fontWeight: 600,
      color: themeColors.ink,
    },
    body1: {
      fontSize: '0.95rem',
      lineHeight: 1.5,
    },
    body2: {
      fontSize: '0.85rem',
      color: themeColors.inkMuted,
      fontVariantNumeric: 'tabular-nums',
    },
    overline: {
      fontSize: '0.65rem',
      lineHeight: 1.2,
      letterSpacing: '0.08em',
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: themeColors.canvas,
          color: themeColors.ink,
          WebkitFontSmoothing: 'antialiased',
        },
      },
    },

    MuiPaper: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          borderRadius: 16,
          border: `1px solid ${themeColors.border}`,
          boxShadow: '0 2px 12px rgba(24, 28, 26, 0.03)',
        },
        outlined: {
          border: `1px solid ${themeColors.border}`,
        },
      },
    },

    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          borderRadius: 12,
          padding: '10px 18px',
          transition: 'all 0.2s cubic-bezier(0.2, 0, 0, 1)',
        },
        outlined: {
          borderColor: themeColors.border,
          backgroundColor: themeColors.surface,
        },
      },
      variants: [
        {
          props: { variant: 'contained', color: 'primary' },
          style: containedButtonHover(themeColors.primary.dark),
        },
        {
          props: { variant: 'text', color: 'primary' },
          style: { color: themeColors.primary.light },
        },
        {
          props: { variant: 'outlined', color: 'primary' },
          style: {
            color: themeColors.primary.light,
            borderColor: themeColors.primary.light,
          },
        },
        {
          props: { variant: 'contained', color: 'secondary' },
          style: containedButtonHover(themeColors.secondary.dark),
        },
      ],
    },

    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: themeColors.surface,
          borderRadius: 16,
          boxShadow: '0 2px 10px rgba(24, 28, 26, 0.03)',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: themeColors.border,
            transition: 'border-color 0.2s ease',
          },
          '&.MuiInputBase-colorPrimary': inputAccent(themeColors.primary.light),
          '&.MuiInputBase-colorSecondary': inputAccent(
            themeColors.secondary.main,
          ),
          '&.MuiInputBase-colorInfo': inputAccent(themeColors.info),
          '&.MuiInputBase-colorError': inputAccent(themeColors.error),
        },
      },
    },

    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 8,
          borderRadius: 999,
          backgroundColor: themeColors.border,
          '&.MuiLinearProgress-colorSecondary .MuiLinearProgress-bar': {
            backgroundColor: themeColors.secondary.main,
          },
        },
        bar: {
          borderRadius: 999,
        },
      },
    },

    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          color: themeColors.inkMuted,
          transition: 'color 0.15s ease',
          '&:hover': {
            color: themeColors.primary.light,
          },
        },
        colorPrimary: {
          color: themeColors.primary.light,
          '&:hover': {
            color: themeColors.primary.light,
          },
        },
        colorSecondary: {
          color: themeColors.secondary.main,
          '&:hover': {
            color: themeColors.secondary.light,
          },
        },
      },
    },

    MuiTabs: {
      styleOverrides: {
        indicator: {
          backgroundColor: themeColors.secondary.main,
        },
      },
    },

    MuiTab: {
      styleOverrides: {
        root: {
          color: themeColors.inkMuted,
          '&:hover': {
            color: themeColors.ink,
          },
          '&.Mui-selected': {
            color: themeColors.secondary.main,
          },
        },
      },
    },

    MuiBottomNavigationAction: {
      styleOverrides: {
        root: {
          color: themeColors.inkMuted,
          '&.Mui-selected': {
            color: themeColors.secondary.main,
          },
        },
      },
    },

    MuiMenuItem: {
      styleOverrides: {
        root: {
          '&.Mui-selected': {
            color: themeColors.secondary.main,
          },
        },
      },
    },

    MuiChip: {
      styleOverrides: {
        label: {
          fontSize: '0.8rem',
          fontWeight: 500,
        },
      },
    },

    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderColor: themeColors.border,
          color: themeColors.inkMuted,
          '&.Mui-selected': {
            backgroundColor: themeColors.primary.main,
            color: themeColors.ink,
            borderColor: themeColors.primary.main,
            '&:hover': {
              backgroundColor: themeColors.primary.dark,
            },
          },
        },
      },
    },
  },
});

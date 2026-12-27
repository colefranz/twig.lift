export const themeColors = {
  primary: {
    main: '#C26D76', // Dusty Rose / Muted Oxblood Pink
    light: '#D98E96',
    dark: '#9B4F58',
  },
  secondary: {
    main: '#6E8278', // Weathered Sage Slate
    light: '#8CA196',
    dark: '#52635A',
  },
  success: '#6E8278', // Harmonized with sage slate
  warning: '#C99A5B', // Warm earthy ochre
  info: '#6E8FA3', // Muted slate blue
  error: '#B54D4D', // Deep brick red
  canvas: '#111011', // Deep warm charcoal
  surface: '#181617', // Slightly rosy-warm dark surface
  ink: '#F0ECEC', // Soft warm off-white
  inkMuted: '#9E9091', // Muted dusty stone
  border: '#2D282A', // Subtle border tuned to surface
} as const;

export const themeBackground = themeColors.canvas;

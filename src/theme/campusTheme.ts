import { defineTheme } from '@astryxdesign/core/theme';

/**
 * Astryx theme for Campus Event Hub.
 * Burgundy accent on a warm cream page, paper surfaces, ink text — the same
 * palette the site's own CSS tokens use, so Astryx fields and site chrome agree.
 */
export const campusTheme = defineTheme({
  name: 'campus',
  color: { accent: '#681F33', neutralStyle: 'warm', contrast: 'standard' },
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: { family: 'Inter Variable', fallbacks: "'Inter', -apple-system, system-ui, sans-serif" },
    heading: {
      family: 'Fraunces Variable',
      fallbacks: "'Fraunces', Georgia, serif",
      weight: 'semibold',
      weights: { 1: 'semibold', 2: 'semibold' },
    },
  },
  radius: { base: 4, multiplier: 1 },
  motion: { tempo: 0.85, character: 'crisp' },
  tokens: {
    '--color-background-body': ['#F5EFE5', '#241F1D'],
    '--color-background-surface': ['#FFFCF7', '#2B2422'],
    '--color-background-card': ['#FFFCF7', '#2B2422'],
    '--color-background-muted': ['#F0E7DA', '#332B27'],
    '--color-border': ['#E5DACE', '#463B35'],
    '--color-border-emphasized': ['#D3C3B2', '#5A4C44'],
    '--color-text-primary': ['#241F1D', '#F5EFE5'],
    '--color-text-secondary': ['#766D68', '#C9BDB2'],
    '--color-accent': ['#681F33', '#C98A9B'],
  },
});

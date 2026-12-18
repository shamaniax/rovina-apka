/**
 * High-contrast dark instrument palette for Rovina.
 * Optimized for maximum legibility in pitch-dark campervan cabins.
 */

const darkPalette = {
  // Legacy aliases
  text: '#F8FAFC',
  tint: '#00E676',

  // Core surfaces
  background: '#07090D',
  foreground: '#F8FAFC',

  // Elevated instrument surfaces
  card: '#11161F',
  cardElevated: '#171E2B',
  cardForeground: '#F8FAFC',

  // Primary action color
  primary: '#00E676',
  primaryForeground: '#04140B',

  // Secondary surfaces
  secondary: '#1A2230',
  secondaryForeground: '#E2E8F0',

  // Muted labels and subtle guides
  muted: '#141B26',
  mutedForeground: '#8C9BB0',

  // Accent
  accent: '#1E293B',
  accentForeground: '#F8FAFC',

  // Borders and inputs
  border: '#232F42',
  input: '#0D121A',
  inputBorder: '#2D3C54',

  // Level status colors (high-contrast night instrument)
  levelGreen: '#00E676',
  levelGreenDim: 'rgba(0, 230, 118, 0.16)',
  levelGreenGlow: 'rgba(0, 230, 118, 0.35)',

  levelAmber: '#FF9100',
  levelAmberDim: 'rgba(255, 145, 0, 0.16)',
  levelAmberGlow: 'rgba(255, 145, 0, 0.32)',

  levelRed: '#FF3D3D',
  levelRedDim: 'rgba(255, 61, 61, 0.16)',
  levelRedGlow: 'rgba(255, 61, 61, 0.32)',

  // Destructive
  destructive: '#FF3D3D',
  destructiveForeground: '#FFFFFF',

  // Instrument grid lines
  crosshair: '#334155',
  ringStroke: '#253247',
  bezelStroke: '#384862',
};

const colors = {
  light: darkPalette,
  dark: darkPalette,
  radius: 14,
};

export default colors;

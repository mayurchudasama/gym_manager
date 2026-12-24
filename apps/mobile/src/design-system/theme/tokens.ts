import {Fonts} from '../tokens/fonts';

/** Gym Manager design tokens, taken from the mockups in gym-context/docs/design. */
export const designTokens = {
  metadata: {source: 'manual', darkMode: false, primaryColorOverride: true, secondaryColorOverride: true},
  colors: {
    primary: '#14161A',
    onPrimary: '#FFFFFF',
    secondary: '#C6F432',
    success: '#1B6B33',
    warning: '#E8590C',
    error: '#B42318',
    light: {background: '#F4F5F7', surface: '#FFFFFF', text: '#14161A', mutedText: '#5B6170', border: '#D5D8DE'},
    dark: {background: '#101828', surface: '#1D2939', text: '#F9FAFB', mutedText: '#D0D5DD', border: '#344054'},
  },
  spacing: {xs: 4, sm: 8, md: 16, lg: 24, xl: 32},
  radius: {sm: 10, md: 12, lg: 16, xl: 20, pill: 999},
  typography: {
    fontFamily: Fonts.InterRegular,
    sizes: {caption: 12, body: 16, subtitle: 18, title: 24, display: 32},
  },
} as const;

/** Flat palette used by screens and components. */
export const palette = {
  ground: '#F4F5F7',
  card: '#FFFFFF',
  ink: '#14161A',
  inkSoft: '#23262D',
  muted: '#5B6170',
  mutedSoft: '#8A8F9C',
  onDarkMuted: '#B8BDC7',
  border: '#D5D8DE',
  hairline: '#EEF0F3',
  segmentTrack: '#E9EBEF',
  segmentInactive: '#4A4F5C',
  label: '#3D4250',
  navInactive: '#6B7280',
  navBorder: '#E3E5E9',
  lime: '#C6F432',
  limeSoft: '#EEF6D6',
  limeInk: '#2E4200',
  limeIcon: '#3F5A00',
  warning: '#E8590C',
  warningBg: '#FFF1E6',
  warningBorder: '#FFD8B8',
  warningInk: '#A33A08',
  warningInkSoft: '#8A3A06',
  dueInk: '#B4410A',
  onDarkTrack: '#33373F',
  onDarkBorder: '#4A4F5C',
  danger: '#B42318',
  dangerBg: '#FDECEC',
  success: '#1B6B33',
  successBg: '#E6F6EA',
  maleBg: '#E7EEFF',
  /** Frozen (paused) package pill: the same calm blue as the male tag. */
  frozenBg: '#E7EEFF',
  frozenInk: '#2F4BB8',
  maleInk: '#2F4BB8',
  femaleBg: '#FCE8F3',
  femaleInk: '#A11D66',
  /** Text links such as "See all" on the dashboard. */
  link: '#3B5BDB',
  scrim: 'rgba(20, 22, 26, 0.5)',
  white: '#FFFFFF',
} as const;

export const fonts = {
  heading: Fonts.SpaceGroteskBold,
  headingSemi: Fonts.SpaceGroteskSemiBold,
  headingMedium: Fonts.SpaceGroteskMedium,
  body: Fonts.InterRegular,
  bodyMedium: Fonts.InterMedium,
  bodySemi: Fonts.InterSemiBold,
  bodyBold: Fonts.InterBold,
} as const;

export const MIN_TOUCH = 44;

export type ColorMode = 'light' | 'dark';
export function colorsForMode(mode: ColorMode) {
  return {...designTokens.colors, ...designTokens.colors[mode]};
}

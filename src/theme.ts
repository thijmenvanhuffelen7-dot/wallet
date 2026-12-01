// Design tokens uit het bouwplan. Gebruik altijd deze waarden, nooit losse hex-codes in schermen.

export const colors = {
  bg: '#000000',
  card: '#121214',
  border: '#1F1F24',
  accent: '#89CFF0',
  onAccent: '#0A0A0A',
  text: '#FFFFFF',
  textSecondary: '#8F8F98',
  gain: '#5BD86A',
  loss: '#FF5A4E',
  pill: '#1A1A1E',
  input: '#17171A',
} as const;

export const radius = {
  card: 26,
  pill: 999,
  icon: 999,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

export const type = {
  balance: { fontFamily: fonts.extrabold, fontSize: 62, letterSpacing: -2, color: colors.text },
  h1: { fontFamily: fonts.extrabold, fontSize: 26, letterSpacing: -0.5, color: colors.text },
  list: { fontFamily: fonts.semibold, fontSize: 18, color: colors.text },
  body: { fontFamily: fonts.medium, fontSize: 16, color: colors.text },
  small: { fontFamily: fonts.medium, fontSize: 14, color: colors.textSecondary },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSecondary },
} as const;

export const BUTTON_HEIGHT = 56;

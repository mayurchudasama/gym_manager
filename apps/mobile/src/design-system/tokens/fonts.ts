export const Fonts = {
  System: undefined,
  InterRegular: 'Inter-Regular',
  InterMedium: 'Inter-Medium',
  InterSemiBold: 'Inter-SemiBold',
  InterBold: 'Inter-Bold',
  SpaceGroteskMedium: 'SpaceGrotesk-Medium',
  SpaceGroteskSemiBold: 'SpaceGrotesk-SemiBold',
  SpaceGroteskBold: 'SpaceGrotesk-Bold',
} as const;

export type FontName = keyof typeof Fonts;

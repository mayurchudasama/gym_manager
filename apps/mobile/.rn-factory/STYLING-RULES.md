# React Native Styling and Responsive UI Rules

This file is a mandatory implementation contract for every RN Factory generated or incrementally updated project.

## Required structure

Use a centralized design system and locally scoped styles:

```text
src/
├── design-system/
│   ├── tokens/
│   │   ├── colors.ts
│   │   ├── spacing.ts
│   │   ├── typography.ts
│   │   ├── radius.ts
│   │   ├── shadows.ts
│   │   └── index.ts
│   ├── theme/
│   │   ├── lightTheme.ts
│   │   ├── darkTheme.ts
│   │   ├── ThemeProvider.tsx
│   │   └── useTheme.ts
│   └── components/
│       └── ComponentName/
│           ├── ComponentName.tsx
│           └── styles.ts
└── features/
    └── feature-name/
        └── screens/
            └── ScreenName/
                ├── ScreenNameScreen.tsx
                └── styles.ts
```

- Keep reusable visual primitives in `design-system/components`.
- Keep screen-only styles beside that screen in `styles.ts`.
- One route-level screen must still have one dedicated `*Screen.tsx` file.
- Do not create one global stylesheet containing unrelated screen styles.

## Tokens and themes

- Centralize colors, spacing, font families, font sizes, line heights, radii, shadows, opacity, icon sizes, and common control heights.
- Never duplicate a design value across screens when it represents the same visual token.
- Do not hardcode theme colors, common spacing, font families, radii, or shadows inside screen components.
- Explicit uploaded design evidence and enabled Studio theme overrides are authoritative. Do not replace exact supplied values with generic defaults.
- Use typed light and dark themes when dark mode is enabled. When dark mode is disabled, do not invent it.
- Apply uploaded custom fonts through centralized typography tokens and use the correct registered PostScript/font-family names on Android and iOS.
- Generate `src/design-system/tokens/fonts.ts` containing every registered font as a typed `Fonts` constant. Convert filenames to stable property names, for example `Lato-Bold.ttf` becomes `Fonts.LatoBold` with runtime value `Lato-Bold`.
- Import and reference font families through that constant everywhere: `fontFamily: Fonts.LatoBold`. Raw literals such as `fontFamily: 'Lato-Bold'` are forbidden in screens, components, themes, and style modules.
- Keep `Fonts.System` available for the platform default font instead of scattering `undefined` font-family decisions.

## StyleSheet usage

- Use React Native `StyleSheet.create` for static styles.
- Use a typed `createStyles(theme)` factory for theme-dependent styles and memoize it with `useMemo`.
- Inline styles are allowed only for genuinely runtime-calculated values such as measured dimensions, animated values, safe-area insets, or data-driven colors that cannot be represented by a known variant.
- Do not emit large inline style objects in JSX.
- Prefer typed component variants (`size`, `tone`, `state`) over merging arbitrary style fragments throughout screens.
- Use `StyleProp` only where consumer customization is intentionally part of a reusable component API.

## Responsive layout

- Reproduce the supplied design while adapting safely to supported Android and iOS viewport sizes.
- Prefer flexbox, content-driven height, `minWidth`/`maxWidth`, percentages, `aspectRatio`, and `useWindowDimensions` over fixed screen coordinates.
- Never scale an entire screen from one reference screenshot or use absolute positioning for normal document flow.
- Absolute positioning is allowed only when the design clearly requires overlays, badges, floating controls, or decorative layers; it must remain safe at narrow widths and large text sizes.
- Use explicit breakpoints only when the layout structure must change, for example phone versus tablet or portrait versus landscape. Keep breakpoint logic centralized and typed.
- Constrain wide tablet content with a centered `maxWidth` when stretching would damage readability or design fidelity.
- Lists and grids must calculate columns and item width from available space; do not assume one device width.
- Images must use the correct `resizeMode`, preserve their aspect ratio, and never be stretched or upscaled beyond approved quality.
- Text must wrap without clipping. Support font scaling and long localized strings; use `numberOfLines` only when truncation is part of the approved design.
- Touch targets must remain at least 44×44 points where practical and controls must remain usable at accessibility font sizes.

## Safe areas, keyboard, and navigation chrome

- Use `react-native-safe-area-context` and consume runtime top and bottom insets exactly once.
- Headers, fixed buttons, scroll content, bottom tabs, drawers, sheets, modals, Android gesture/three-button navigation, and the iOS home indicator must not overlap.
- Keyboard-aware rules from `KEYBOARD-INPUT-RULES.yaml` remain mandatory. Focused inputs, inline errors, and submit controls must stay reachable.
- Do not hide overlap bugs with guessed padding, device-specific magic numbers, or by disabling Android edge-to-edge.

## Platform differences

- Keep the same component tree and design language on Android and iOS unless the approved design requires a platform-specific control.
- Use `Platform.select` only for real platform differences such as shadow implementation, keyboard behavior, native control metrics, or font naming.
- Do not maintain separate full Android and iOS screen stylesheets unless there is documented design evidence for materially different layouts.

## Required verification

- Test at least one narrow phone, one common phone size, and one wide/tablet layout when the application supports tablets.
- Test portrait and landscape when rotation is supported.
- Test Android gesture navigation, Android three-button navigation, and an iPhone with a home indicator.
- Verify normal and large accessibility text, long translated copy, keyboard-open forms, lists, empty/error/loading states, and fixed navigation/actions.
- Add component tests for meaningful responsive branches and theme variants.
- A screen is not complete if it matches one reference screenshot but clips, overlaps, stretches, or becomes unusable on another supported viewport.

## Forbidden patterns

- One huge global `styles.ts` for the entire application.
- Copy-pasted colors, spacing, typography, radii, and shadows.
- Fixed device width/height assumptions such as designing only for 375×812.
- Runtime `Dimensions.get('window')` values captured once at module load for responsive layout; use `useWindowDimensions` so rotation and resizing update.
- Minified, single-line, or unformatted component/style files.
- Web CSS units or properties unsupported by React Native.
- Styling shortcuts that reduce pixel fidelity to the supplied design.

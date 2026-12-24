# Localization Rules

- All user-visible application copy, accessibility text, validation, empty/error states, notifications, and permission explanations use localization keys.
- Raw JSX text and raw user-facing string props are forbidden. This includes `<Text>Save</Text>`, button labels, placeholders, accessibility labels/hints, dialog copy, toast copy, list empty/error/loading copy, and static design sample labels. Render them through the configured translation hook/component.
- Never render a raw key. Every lookup requires a human-readable default fallback and every supported locale must contain the key.
- Keep API/user content as data; do not translate names or free-form backend values. Map semantic backend enums/status codes to localized labels, and use interpolation for values embedded in a sentence.
- Keep locale files feature-scoped where practical and enforce identical key sets across locales.
- Format dates, times, numbers, percentages, units, and currency with locale-aware APIs; do not concatenate localized sentences from fragments.
- Support pluralization, interpolation, grammatical context, and RTL mirroring without mirroring brand assets or directional media incorrectly.
- Layouts must tolerate long translations and accessibility font sizes without clipping or overlapping.
- Persist a valid user locale override and fall back deterministically to configured default/fallback languages.
- Test missing-key fallback, key parity, pluralization, formatting, RTL, and representative long-copy layouts.

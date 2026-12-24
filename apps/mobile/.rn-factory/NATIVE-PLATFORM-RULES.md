# Native Platform Rules

- Every required native capability must be configured and verified independently on Android and iOS.
- Keep application IDs, bundle IDs, schemes/flavors, signing placeholders, URL schemes, associated domains, permissions, and environment files consistent with the validated specification.
- Add only permissions and Info.plist usage descriptions required by enabled features; descriptions must be clear and localized where supported.
- Respect Android edge-to-edge, status/navigation bars, gesture and three-button insets, back behavior, adaptive icons, notification channels, and supported SDK requirements.
- Respect iOS safe areas, home indicator, Dynamic Island/notches, scene/app lifecycle, privacy manifests, URL handling, asset catalogs, font registration, and CocoaPods configuration.
- Prefer autolinking. Native manual linking or build-file edits require documented evidence and idempotent generation.
- Keep platform differences behind typed adapters; do not fork whole screens without an approved platform-specific design.
- Native setup must be repeatable: incremental generation must not duplicate manifest entries, plist keys, build phases, pods, resources, or Gradle configuration.
- When native builds are enabled, verify the configured Android variants and iOS schemes; otherwise run non-destructive manifest/plist/project consistency checks.

# Asset Registry Rules

- Copy approved icons, images, logos, fonts, app icons, and splash assets into their designated typed asset directories; never reference Studio upload/temp paths at runtime.
- Generate typed registries such as `Images`, `Logos`, and `Fonts` with stable semantic property names.
- Import assets through registries instead of scattering `require()` calls and filename strings across screens.
- Use vector icons for ordinary interface symbols and uploaded files for brand/custom artwork according to DESIGN-INPUT-ASSET-RULES.yaml.
- Preserve density variants, transparency, color space, aspect ratio, and source quality. Never upscale low-resolution raster assets.
- Declare each asset's semantic purpose, source, dimensions, format, and consumers in the generated asset manifest.
- Detect duplicate content/names, unsupported/corrupt files, missing registry entries, and unused copied assets.
- Meaningful assets require localized accessibility descriptions; decorative assets must be hidden from accessibility.
- Test registry exports and verify Android/iOS bundling for every referenced asset and custom font.


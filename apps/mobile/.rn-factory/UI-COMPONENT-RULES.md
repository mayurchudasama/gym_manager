# React Native UI Component Identification Rules

## Purpose

Before implementing any supplied Figma node or local screen export, inventory every visible component and assign its runtime behavior. Explicit screen requirements, navigation settings, and Screen–API mappings override inference. When the user leaves behavior unspecified, infer a safe conventional implementation from visual evidence and the mapped OpenAPI contract.

Every `api.screenMappings[].routeParamBindings` entry is an authoritative destination-screen binding. Match `target` to the exact visible design text or named component, read the typed value from `route.params[parameter]`, apply it to the configured property, and use `fallback` only when the parameter is absent. Do not leave the matched placeholder static, do not use `any`, and never pass or render secrets through navigation parameters.

## Asset priority

1. Reuse a matching file from `design.localAssets.icons`, `images`, or `logos`.
2. Preserve genuine brand marks and custom product artwork; never approximate them.
3. For ordinary semantic UI icons with no supplied match, use `@react-native-vector-icons/material-design-icons` through the typed shared `AppIcon` abstraction.
4. Never import a complete screen export as runtime UI.

## Required component inventory

Identify and implement, when visually present: button, text input, password input, multiline input, checkbox, radio button, switch, dropdown, picker, multi-select, date picker, time picker, date-time picker, slider, range slider, search bar, OTP/PIN input, phone input with country code, autocomplete, segmented control, stepper/counter, rating, color picker, file picker, image picker, camera, modal/dialog, alert, bottom sheet, action sheet, tooltip, popover, toast, snackbar, progress bar, activity indicator, skeleton loader, badge, chip/tag, avatar, card, accordion, top tabs, bottom tabs, drawer, carousel, pagination, FlatList, SectionList, ScrollView, WebView, and map.

For every identified component record its label, values/options, selected/disabled/loading/error state, data source, validation, action, accessibility role/label, keyboard behavior, and navigation/API relationship in `.rn-factory/screen-behavior-analysis.json`.

## Default behavior when values are unspecified

- A dropdown, picker, radio group, segmented control, or multi-select must receive options from an explicitly mapped API when one provides them; otherwise use clearly labeled design-visible static options. Never invent backend values.
- Checkbox and multi-select allow multiple choices; radio and segmented controls allow exactly one; switches represent boolean state.
- Submit or button-tap APIs run only after configured validation succeeds.
- Lists use FlatList; grouped lists use SectionList; large/grid collections must not use mapped ScrollView children.
- Every remote component implements loading, success, empty, error/retry, offline, refresh, and pagination states when applicable.
- Date/time, file, image, camera, web, and map capabilities request platform permissions only at the moment they are needed and handle denial.

## Approved library strategy

Prefer React Native core and the already configured React Navigation/design-system components. Install only libraries required by components actually detected; do not add an entire UI suite merely because one control is present.

- General accessible controls and theming: stable `react-native-paper` 5.x when it materially reduces custom implementation; do not use alpha releases.
- Navigation: `@react-navigation/native`, native stack, bottom tabs, drawer, and material top tabs as required.
- Native select: `@react-native-picker/picker`.
- Date/time: `@react-native-community/datetimepicker`.
- Bottom sheets: maintained `@gorhom/bottom-sheet` v5.
- High-performance long lists: React Native FlatList/SectionList by default; use `@shopify/flash-list` only when scale requires it.
- Web content: `react-native-webview`; maps: `react-native-maps` only when a map is present.
- Image/camera: `react-native-image-picker`; documents: `@react-native-documents/picker` only when present.
- Forms and validation: React Hook Form plus Zod using the factory validation rules.

Check current React Native compatibility and choose the latest non-prerelease compatible version at generation time. Avoid abandoned packages and avoid dependencies whose most recent maintenance is older than six months unless no maintained equivalent exists and the exception is documented.

## Verification

- Test component semantics, options, selection state, validation, API trigger, response binding, and navigation.
- Test light/dark themes when enabled.
- Test safe areas and keyboard handling on both platforms with Android edge-to-edge enabled.
- Verify every runtime asset import exists and every native dependency is installed and linked.

# Accessibility Rules

- Every interactive control requires the correct accessibility role, label, state, hint when needed, and a minimum practical 44×44 point target.
- Associate field labels, help text, and inline validation errors; announce submit and asynchronous errors without moving focus unpredictably.
- Set logical focus when screens, modals, sheets, menus, and validation summaries open.
- Support screen readers, switch access, font scaling, bold text, high contrast, reduced motion, and long localized copy.
- Never communicate status using color alone; include text, icon shape, or another semantic cue.
- Decorative images/icons are hidden from accessibility; meaningful images have localized descriptions.
- Preserve logical reading and traversal order. Modal content must trap focus until dismissed.
- Do not disable font scaling to preserve a screenshot. Adapt the layout instead.
- Add accessibility assertions to component tests and manually verify critical flows on Android TalkBack and iOS VoiceOver.


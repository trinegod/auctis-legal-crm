# Verification scope

The guided-tour release passed 54 domain/component tests and 42 Chromium browser tests locally on November 15, 2026. Coverage includes source/evidence navigation, separate source-authenticity and proposition-support states, all nine scenario combinations, comparison, undo, reset, storage failure handling, export and responsive fallback captures. Seven route-level and two dialog accessibility scans found no axe violations in their tested states.

The eight-step tour was checked for unchanged scenario inputs, restored starting route/selection/inspector visibility, Back/Next/Finish, early dismissal, keyboard operation and restored opener focus. Native browser-toolbar focus handoff is permitted; background controls must remain inert. A contrast issue in the color legend was corrected before the passing final run.

Workspace/scenario and tour/color-dialog layouts were captured at 1920×1080, 1440×900, 1280×800, 1024×768 and 768×900. These are browser-emulated dimensions, not physical-device tests. TypeScript, ESLint, formatting and the production build also passed.

The portable build passed ten scripted checks using actual file:// navigation with networking offline and HTTP(S) requests blocked. Its launcher, eight tour steps, color legend, seven routes, stable selection, evidence inspection, scenario comparison, undo/reset/reload and actual downloaded export worked without a development server. Packaged files matched their size/hash manifest. No page exceptions or external requests were observed. Browser-specific file storage remains a limitation.

The repository's GitHub Actions run is the authoritative status for each published commit. CI repeats type checking, lint, formatting, unit/component tests, production build, all browser tests and portable checks on Linux before GitHub Pages deployment. The local results above do not imply a still-pending cloud run has passed.

Automated and agent reviews are engineering and interface evidence only. They do not establish legal validity. No source authority is verified. Uncoached practitioner observation, qualified substantive legal review, physical-device testing and Firefox/Safari/human screen-reader validation have not been performed. Guided feedback after using the tour is not an uncoached usability study.

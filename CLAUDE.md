# Spoons Collector

React 19 + TypeScript app built with Vite, packaged for Android with
Capacitor. General React conventions come from the global `react-conventions`
skill; the rules below are specific to this project and take precedence.

## Commands

- `npm run dev`: dev server on port 2112
- `npm run lint`: oxlint (`react/rules-of-hooks`, `react/exhaustive-deps`
  and `typescript/explicit-function-return-type` are errors; the return-type
  rule is off in tests)
- `npm test`: Vitest + React Testing Library + `@testing-library/user-event`
- `npm run build`: type-check and build

## Git

- Make changes on a branch and open a pull request against `master`; don't
  commit straight to `master`.

## Layout

- Components in `src/components/`, with feature sub-folders (`card/`,
  `sheet/`, `map/`, ...). Hooks in `src/hooks/`. Plain logic modules in
  `src/`. Shared types in `src/types`.
- Test fixtures and stubs (including the Leaflet stub) in `src/test/`.
- Some older components use `export default`; leave them unless already
  changing their exports.

## Styling

- Plain CSS files next to the component (`ActionButton.css`), imported at
  the top of the component. No CSS modules, Tailwind or `clsx`.
- BEM-style class names: `block`, `block-element`, `block--modifier`, plus
  state classes like `is-open`.

## Platform

- Anything that differs on Android goes through Capacitor, guarded by
  `Capacitor.isNativePlatform()` where needed.
- Dialogs, overlays, the full-size card and the full-screen map close on
  Escape and the Android Back button through `useDismiss`
  (`src/hooks/useDismiss.ts`), so only the top one closes. Don't add separate
  Escape handlers.
- Persistent user data uses `@capacitor/preferences`; small UI flags may use
  `localStorage`.

## Good examples to follow

- `src/components/ActionButton.tsx` and its test: component and test style
- `src/components/SelectedPubBar.tsx`: JSDoc, accessible symbol buttons
- `src/hooks/useDismiss.ts`: the latest-callback-in-a-ref pattern

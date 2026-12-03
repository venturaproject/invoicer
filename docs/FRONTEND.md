# Frontend conventions

## Organization

- `src/pages/`: route-level composition and screen state.
- `src/components/`: reusable presentation components.
- `src/components/ui/`: accessible UI primitives and shadcn-style components.
- `src/api/`: typed wrappers for Tauri commands; the only frontend layer that
  invokes backend commands.
- `src/context/`: small cross-cutting state such as theme and locale.
- `src/lib/`: pure shared utilities.

Pages must not import Tauri APIs directly. Call a typed function from
`src/api/<feature>.ts`.

## React and TypeScript

- Prefer functional components, typed props, controlled inputs, and local state.
- Avoid `any`, unsafe casts, and `window` as an application store.
- Extract pure transformations so they can be tested independently.
- Handle loading, error, success, and empty states for asynchronous screens.
- Effects synchronize with external systems; derive render state directly.

## UI and accessibility

- Use semantic theme tokens and existing UI primitives.
- Every control needs an accessible name, visible focus, and keyboard support.
- Icons alone are not sufficient for ambiguous actions.
- Informative images need meaningful alternative text; decorative images use
  empty alt text.
- Dialogs need an accessible name, focus handling, Escape behavior, and a clear
  close action.
- Add user-visible translations to the locale system. Repository
  documentation remains English.

## Data and errors

- Keep response types beside API wrappers.
- Normalize unknown errors before displaying them.
- Never store secrets, tokens, or credentials in `localStorage`.
- Local preferences are not authoritative fiscal data.
- Treat external URLs and imported data as untrusted; justify CSP changes.

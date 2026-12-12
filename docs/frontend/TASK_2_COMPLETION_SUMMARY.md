<a id="frontend-ui-arch-top"></a>

# Frontend Theme & UI Architecture Notes

Summary of VNotes' frontend theme contract, accessible primitive library, and responsive workspace layout in **v2.0.0**.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Theme Contract (`useTheme` + CSS Tokens)

- **Hook Interface**: `useTheme()` returns `{ theme: 'light' | 'dark', toggleTheme: () => void }` and is backed by `ThemeProvider` (`frontend/src/contexts/ThemeContext.tsx`).
- **DOM Sync**: Updates both `.light`/`.dark` class names and `data-theme` on `document.documentElement` so Tailwind v4 variants and CSS custom properties stay synchronized across all routes.
- **Persistence**: Saves explicit user choices in `localStorage` (`vnotes-theme`) and syncs theme preference cleanly in Settings (`/settings`).

## Component Primitives & Layout Parity

| Surface / Primitive | Directory | Verified Guarantees |
| --- | --- | --- |
| **Design Primitives** | `frontend/src/components/ui/` | Accessible `Button`, `Card`, `Input`, `Modal`, `Tabs`, `Badge`, `Toast`, `Table`, `Skeleton`, `EmptyState` |
| **Theme Hook & Toggle** | `frontend/src/hooks/useTheme.ts`, `ThemeToggle.tsx` | Safe context error boundary, keyboard-focusable toggle control |
| **Documentation Index** | `docs/design/DESIGN.md` | Shared palette (`Obsidian Echo` dark & light studio surfaces), typography, and spacing tokens |

All frontend unit, component, property-based, and Chromium Playwright verification scripts pass via `npm run ci` and `npm run test:playwright`.

<p align="right"><a href="#frontend-ui-arch-top">↑ Back to top</a></p>

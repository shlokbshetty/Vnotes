<a id="theme-hook-top"></a>

# Theme Context & `useTheme` Hook Reference

Technical reference for VNotes' light/dark theme management across `ThemeProvider`, `themeContextStore.ts`, and `useTheme.ts`.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Architecture & Files

| Module | Path | Responsibility |
| --- | --- | --- |
| **Provider** | `frontend/src/contexts/ThemeContext.tsx` | Synchronizes `light`/`dark` classes & `data-theme` attribute on `<html>`, persists `vnotes-theme` in `localStorage` |
| **Context Store** | `frontend/src/contexts/themeContextStore.ts` | Defines `ThemeContext` and `ThemeContextType` |
| **Consumer Hook** | `frontend/src/hooks/useTheme.ts` | Exports `useTheme()` and `ThemeContextType` for components |
| **UI Control** | `frontend/src/components/ThemeToggle.tsx` | Accessible toggle button with Sun/Moon icons |

## Usage

```tsx
import { useTheme } from '../hooks/useTheme';

export function ThemeSwitcher() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button type="button" onClick={toggleTheme} aria-label="Toggle color theme">
      Current theme: {theme}
    </button>
  );
}
```

> [!NOTE]
> Calling `useTheme()` outside `<ThemeProvider>` throws `useTheme must be used within a ThemeProvider` to surface wiring mistakes immediately.

## Verification

Theme toggle state synchronization and persistence are verified by frontend Vitest specs (`frontend/src/hooks/useTheme.test.ts` and component suites). See [Design System](../design/DESIGN.md) for light and dark CSS tokens.

<p align="right"><a href="#theme-hook-top">↑ Back to top</a></p>

<a id="design-top"></a>

# VNotes Design System & Tokens

Reference for the **Obsidian Echo** dark palette, **Alabaster Studio** light mode tokens, typography scale, spacing rhythm, and reusable primitive library built in Tailwind CSS v4 (`frontend/src/styles/theme.css`).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/divider-dark.svg">
    <img alt="" src="../assets/divider-light.svg" width="100%">
  </picture>
</p>

## Color Tokens

| Role | Light Value | Dark Value (`Obsidian Echo`) | Usage |
| --- | --- | --- | --- |
| **Canvas / Page Surface** | `#ffffff` | `#131313` | Root application background |
| **Elevated Container** | `#f6f8fa` | `#201f1f` | Panels, cards, side navigation |
| **Primary Accent** | `#1d4ed8` | `#b7c4ff` / `#3e63dd` | Primary actions, active waveform fill |
| **Primary Ink** | `#171717` | `#e5e2e1` | High-contrast body text (WCAG AA+) |
| **Secondary / Success** | `#059669` | `#6ddc9e` | Status badges, completion states |
| **Outline / Hairline** | `#d0d7de` | `#444654` | Borders, dividers, focusable cards |
| **Error Accent** | `#dc2626` | `#ffb4ab` | Validation alerts, destructive actions |

## Typography & Spacing Scale

| Token | Value | Application |
| --- | --- | --- |
| `--font-sans` | Inter / Hanken Grotesk / system-ui | Workspace navigation, editor controls, body text |
| `--font-mono` | JetBrains Mono / monospace | Timecodes (`01:24.5`), REST endpoints, env keys |
| `--radius-md` / `--radius-xl` | `0.375rem` / `0.75rem` | Buttons, inputs, panels, modals |
| Responsive Breakpoint | `< 768px` | Workspace shifts smoothly to single-column stacked view |

## Reusable UI Primitives (`frontend/src/components/ui/`)

| Component | Accessibility & Key Behaviors |
| --- | --- |
| `Button`, `Badge`, `Card`, `Input` | Keyboard focus rings, disabled states, consistent sizes |
| `Modal` | `Escape` close, focus restoration, scrollable `max-h-[90vh]` viewport handling |
| `Tabs` | Arrow-key roving tab navigation + `aria-selected` panels |
| `Toast`, `Skeleton`, `EmptyState`, `Table` | `aria-live` announcements, reduced-motion shimmer fallbacks, responsive wrappers |

<details>
<summary><b>Raw YAML Token Reference (Obsidian Echo)</b></summary>

```yaml
colors:
  surface: '#131313'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#c4c5d6'
  outline-variant: '#444654'
  primary: '#b7c4ff'
  primary-container: '#3e63dd'
  tertiary: '#6ddc9e'
  error: '#ffb4ab'
```

</details>

<p align="right"><a href="#design-top">↑ Back to top</a></p>

<a id="contributing-top"></a>

# Contributing to VNotes

Thank you for helping improve VNotes! Whether you are fixing a bug, adding a test, refining UI accessibility, or polishing documentation, this guide keeps every contribution consistent and CI-ready.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg">
    <img alt="" src="docs/assets/divider-light.svg" width="100%">
  </picture>
</p>

## Local Development Setup

> [!NOTE]
> VNotes uses Node.js built-in SQLite (`node:sqlite`), so **Node.js `>= 22.5.0`** is required. Check your version with `node -v`.

1. **Install dependencies** across the root workspace, backend, and frontend:

   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Copy environment templates**:

   ```bash
   cp .env.example .env
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

3. **Start the full local stack** (Express API on `:3001`, Vite app on `:3000`):

   ```bash
   npm run dev
   ```

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg">
    <img alt="" src="docs/assets/divider-light.svg" width="100%">
  </picture>
</p>

## Standards & Workflows

| Area | Convention / Tool | Notes |
| --- | --- | --- |
| **Commits** | [Conventional Commits](https://www.conventionalcommits.org/) | Use `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `ci:`, `chore:` |
| **Code Style** | Prettier + Flat ESLint (`--max-warnings 0`) | Run `npm run format` before staging changes |
| **Pre-Commit** | Husky + `lint-staged` | Runs Prettier check, ESLint, and fast backend unit tests automatically |
| **Docs & Diagrams** | `npm run docs:diagrams` + `npm run docs:check` | Regenerate diagram SVGs when `.mmd` sources or docs change |
| **Secrets** | `.gitignore` + Zod env validation | Never commit `.env*`, API keys, or `.sqlite*` database files |

> [!TIP]
> See [Development Setup](docs/DEVELOPMENT.md) for Windows PowerShell tips, and [Architecture](docs/ARCHITECTURE.md) before modifying backend repositories or routes.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/divider-dark.svg">
    <img alt="" src="docs/assets/divider-light.svg" width="100%">
  </picture>
</p>

## Pull Request Verification Checklist

Before opening a pull request against `main`, confirm all local checks pass:

```bash
npm run ci
npm run test:playwright
npm run docs:check
```

1. `npm run ci` exits `0` (ESLint, Prettier, TypeScript checks, backend unit/integration tests, frontend unit/component tests, backend HTTP E2E, and production builds).
2. `npm run test:playwright` passes cleanly when changing routes, UI flows, auth, playback, or API contracts.
3. `npm run docs:check` passes when editing Markdown files, diagrams, or links.
4. Every new feature or bug fix includes regression tests and updated documentation where applicable.

<p align="right"><a href="#contributing-top">↑ Back to top</a></p>

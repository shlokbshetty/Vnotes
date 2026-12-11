# Contributing to VNotes

Thank you for contributing to VNotes! Please follow the guidelines below so changes stay clean, tested, and ready for CI.

## Development Setup

1. Ensure **Node.js >= 22.5.0** is installed (`node -v`).
2. Install dependencies across root, backend, and frontend:

   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

3. Copy `.env.example` files in `backend/` and `frontend/` to `.env`.
4. Start both dev servers:

   ```bash
   npm run dev
   ```

## Coding Standards

- **Commits**: Follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `ci:`, `refactor:`).
- **Pre-commit hooks**: Husky + `lint-staged` automatically run Prettier check, ESLint (`--max-warnings 0`), and fast backend unit tests on staged files.
- **Formatting**: Run `npm run format` before committing.
- **Secrets**: Never commit `.env` files, API keys, or `.sqlite*` database files.

## Verification Checklist Before Opening a PR

1. `npm run ci` passes with zero errors or warnings (lint, format check, typecheck, backend tests, frontend tests, backend E2E, production builds).
2. `npm run test:playwright` passes cleanly if you changed UI flows, routes, auth, or API contracts.
3. New features include corresponding unit, integration, or Playwright tests.

## Summary

<!-- Describe what this pull request changes and why. Reference any related issue numbers. -->

Closes #

## Type of Change

- [ ] Bug fix (non-breaking change fixing an issue)
- [ ] New feature (non-breaking change adding functionality)
- [ ] Breaking change (update modifying existing API, auth, or data contracts)
- [ ] Documentation or diagram update

## Verification Run Locally

Confirm every applicable check passed before requesting review:

- [ ] `npm run ci` (lint, format check, TypeScript typecheck, backend & frontend tests, builds)
- [ ] `npm run test:playwright` (real browser Playwright end-to-end suite, when touching UI/routes/API)
- [ ] `npm run docs:check` (when modifying Markdown files, links, or diagrams)

## Security & Hygiene Checklist

- [ ] No `.env`, API keys, tokens, passwords, or `.sqlite*` files committed
- [ ] User inputs validated with Zod on backend boundaries
- [ ] New behavior includes unit, integration, or Playwright regression tests

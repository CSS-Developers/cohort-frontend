# Cohort Learn Frontend

## Shared UI setup

The learner app installs the existing `packages/ui` through its local
`file:../../packages/ui` dependency. Run `pnpm install --frozen-lockfile` from
`apps/learner` with the pinned pnpm 10. No root workspace or separate UI
installation is needed.
`@cohort/ui` declares React and its types as peers supplied by the app, and Next
transpiles its TypeScript source. Import shared components from `@cohort/ui`.
After changing UI package contents, run `pnpm install` in the learner app to
refresh its local package snapshot and review any lockfile changes.

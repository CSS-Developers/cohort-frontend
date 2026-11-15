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

## API types (M00)

Run from `apps/learner` with Node.js 22.18+ and the pinned pnpm 10 (via Corepack):

```sh
pnpm install --frozen-lockfile
pnpm api:generate
pnpm api:check
pnpm type-check
pnpm build
```

`src/lib/api/openapi.json` is the canonical backend schema, exported from merged
`main` at `3ea3a1a45a096793dd9d45b544b9ec975474e0c0` (excluding PR35).
`schema-source.json` records the exact commit, export command and SHA-256.
The pinned `openapi-typescript@7.13.0` generates `schema.d.ts`; binary fields use
`Blob`, while dates and UUIDs remain strings. Commit the snapshot, provenance and
generated types together. `api:check` verifies the source/hash and compares freshly
generated output byte for byte without requiring a backend or network access.

To reproduce the export, use a separate clean backend checkout at that exact
commit, install its locked dependencies with `uv sync --frozen`, then run:

```sh
pnpm api:sync /absolute/path/to/pinned/backend
pnpm api:generate
pnpm api:check
```

The sync script rejects a different commit or dirty checkout and uses the backend's
canonical `spectacular --validate --fail-on-warn --format openapi-json` export with
`config.settings.test`. Use local development services/settings, never production
credentials. Changing the pin requires reviewing the backend contract and updating
both scripts. No backend checkout is needed for ordinary frontend checks.

Canonical types include **planned/provisional operations**. Schema presence does
not establish endpoint availability. Review `x-implementation`,
`x-contract-status`, `x-path-origin`, `x-decisions` and the owning runtime routes.
Some additional runtime operations lack these inventory annotations; verify them
against the pinned backend rather than interpreting missing metadata as availability.

`src/lib/api.ts` remains the sole transport. Generated types check login/code
request bodies and describe draft/job responses without changing URLs, JSON,
token storage, cookies or errors. The existing base URL still includes `/api/v1`;
generated path keys include that prefix and are not passed to fetch directly.
Existing login response and workspace result/unit types remain unchanged: login
can return an MFA challenge, and runner/unit contracts differ from the UI's mock
shapes. Resolving those behavior gaps is separate work; this integration adds no
runtime validation or endpoint support. Existing consumers are checked by app
type-check/build. No frontend CI workflow currently exists; include `api:check`
alongside those commands when one is added.

# Cohort Learn Frontend

Frontend workspace for Cohort Learn. The frontend follows the implementation plan:

- Next.js PWA with TypeScript
- Tailwind CSS and shadcn/ui
- TanStack Query for server state
- Lucide for icons
- `apps/learner` for learner, mentor, and shared product journeys
- `apps/admin` for administration and CMS journeys
- `packages/ui` for the shared design system

## Ownership

### Johnson

- `packages/ui`
- `apps/learner/src/features/auth`
- `apps/learner/src/features/access`
- `apps/learner/src/features/quiz`
- `apps/learner/src/features/exam`
- `apps/learner/src/features/billing`
- `apps/learner/src/features/achievements`
- `apps/learner/src/features/certificates`
- `apps/learner/src/features/community`

### Maurus

- App shells, routing, PWA setup, translations, and query setup
- Learning catalogue, lessons, and progress
- Code workspace and labs
- Projects, mentor app, admin app, and CMS screens

Feature folders are intentionally scaffolded with `.gitkeep` files so the ownership
boundaries remain visible immediately after cloning.

## Landing page

The first landing-page pass is in `apps/learner/src/app/page.tsx`. It introduces
the initial visual language and reusable primitives in `packages/ui/src/components.tsx`:
an editorial serif accent, warm neutral canvas, rounded learning cards, purple
path highlights, and reduced-motion-safe entrance transitions. The page story
flows from the learner's aspiration, through paths and practice, into community
and a low-pressure start. Pricing is intentionally secondary.

# Smoke tests

Python Playwright scripts that drive both apps in a real browser.

```bash
pip install playwright && playwright install chromium
npm i axe-core            # for axe_check.py
mkdir -p shots
pnpm --filter @cohort/learner build && pnpm --filter @cohort/learner start &   # :3000
pnpm --filter @cohort/admin build && pnpm --filter @cohort/admin start &       # :3001
python tools/smoke/e2e_flow.py      # lesson, Python/SQL tasks, lab, project, phone workspace
python tools/smoke/e2e_admin.py     # mentor review, admin actions + audit, CMS rules, CSV import
python tools/smoke/e2e_offline.py   # lesson readable offline, offline fallback
python tools/smoke/axe_check.py     # WCAG 2.2 AA, serious/critical only
```

Run them against production builds. The service worker only registers in production.

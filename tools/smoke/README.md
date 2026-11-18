# Smoke tests

Python Playwright scripts that drive both apps in a real browser on demo data. CI runs them on every pull request (`.github/workflows/ci.yml`).

```bash
pip install playwright==1.65.2 && python -m playwright install chromium
mkdir -p shots
NEXT_PUBLIC_API_MOCK=true ALLOW_MOCK_BUILD=true pnpm --filter @cohort/learner build && pnpm --filter @cohort/learner start &   # :3000
NEXT_PUBLIC_API_MOCK=true ALLOW_MOCK_BUILD=true pnpm --filter @cohort/admin build && pnpm --filter @cohort/admin start &       # :3001
python tools/smoke/e2e_learner.py    # home, track map and module page, desktop and 360px phone
python tools/smoke/e2e_flow.py       # lesson, Python and SQL tasks, lab, project, phone workspace
python tools/smoke/e2e_accounts.py   # sign-up, onboarding, login, bell, community, verification, portfolio
python tools/smoke/e2e_features.py   # reset, quiz and mock exam, certification lobby, access states, billing, settings, offline, 360px widths
python tools/smoke/e2e_offline.py    # lesson readable offline, offline fallback
python tools/smoke/e2e_admin.py      # mentor review, admin actions and audit, CMS rules, CSV import
python tools/smoke/axe_check.py      # WCAG 2.2 AA on 20 screens, light and dark, serious and critical only
```

- Run them against production builds. The service worker only registers in production.
- Set `LEARNER_URL` and `ADMIN_URL` to test other addresses.
- Each script exits with 1 when a step fails, and saves screenshots of failures in `shots/`.
- The demo keeps one account per browser, so `e2e_accounts.py` signs up a new learner in its own browser context.

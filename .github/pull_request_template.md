## What this changes

<!-- One or two sentences: the module and slice (e.g. M04 code workspace), and what a learner, mentor or admin can now do. -->

## Spec and plan

<!-- Sections this implements, e.g. §19.1 Readiness, plan M08. Note anything left out and why. -->

## Screenshots (UI changes)

<!-- Desktop 1366px and phone 360px; light and dark where the change affects colour. -->

## How it was tested

- [ ] CI passes (lint, type-check, build, size budget, smoke tests)
- [ ] Checked on a 360px phone width
- [ ] Loading, empty and error states built (§19.4)

## Security checklist (§15.3)

- [ ] No secrets, credentials or real personal data in the code, history or screenshots
- [ ] The API stays the authority: no permission or grade is decided only in the browser
- [ ] Tokens: access token kept in memory; nothing sensitive in localStorage or the URL
- [ ] User and learner content is rendered as text (no `dangerouslySetInnerHTML` with untrusted input)
- [ ] Learner code runs only in sandboxed workers or iframes
- [ ] Content Security Policy and security headers unchanged, or the change is explained
- [ ] The demo mock cannot ship in a production build
- [ ] New dependencies reviewed; `pnpm audit --prod` has no high findings
- [ ] OWASP Top 10 considered for this change

## Review

Frontend and UX/UI changes are approved by Kekeli (implementation plan). After merge: Martin tests on staging, and the module is tagged (e.g. `m04-complete`).

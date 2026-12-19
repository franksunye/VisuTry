# Agent Instructions — VisuTry

**Status:** Active  
**Last reviewed:** 2026-12-14 (execution-governance update; architectural rules below not re-audited in this change)  
**Owner:** Engineering  

---

## Before You Start

Check [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and the linked Issue first for current scope, priority, next action and acceptance. Then read the relevant documents in order:

1. `docs/project/architecture.md` — Current technical reality (rendering strategy, session data flow, DB schema)
2. `docs/decisions/ADR-005-ssr-to-client-gate.md` — Why public pages use client-side gates instead of SSR
3. `docs/product/product-plan.md` — Product North Star and standing capability boundaries
4. This document — Architectural rules and conventions

---

## Architectural Rules (Must Follow)

### 1. Rendering Strategy

- **All public pages must be SSG (●)**. Verify with `next build` output after changes.
- **`getServerSession()` is only allowed in `src/app/api/**` and `src/app/[locale]/admin/**`**. Never in root layout, locale layout, or any `(main)` page.
- New pages that need auth-aware UI must use the **client-side gate pattern** (see `StyleExplorerGate.tsx` as reference).
- `setRequestLocale(locale)` must be called in every layout and page that uses `next-intl/server` functions (`getTranslations`, `getMessages`).

### 2. Session Data Flow

- The JWT token is the **read source** for user data. Do not call `prisma.user.findUnique()` in pages — read from `session.user` instead.
- API routes that **write** user data update the DB directly, then the client calls `session.update()` to refresh the token.
- JWT callback syncs from DB: on login, on `trigger='update'` (rate-limited to 30s), and every 15 minutes.

### 3. Database (Neon)

- Do NOT call `prisma.$connect()` for warm-up. The Neon HTTP driver creates a new HTTP request per query; pre-connecting is a no-op.
- The `DATABASE_URL` uses the PgBouncer pooler. Prisma CLI (migrations) uses `DIRECT_URL`.
- Cold starts (500ms–few seconds) are handled via `connect_timeout` in the connection string, not by application-level warm-up.

### 4. Performance Monitoring

- `perfLogger` (`src/lib/performance-logger.ts`) is a singleton. In serverless concurrent execution, `end()` may not find `start()` — this is expected and silently skipped.
- Do not add new singleton-based state that assumes a single-request lifecycle.

---

## Current Work and Reporting

Use [VisuTry — Goals & Delivery](https://github.com/users/franksunye/projects/3) and its linked Issues for current goals, priority, responsible role, status and review dates. Record the next action, acceptance and evidence on the Issue; link the implementation PR. Update the Project when work starts, enters review, ships, becomes blocked or reaches a measurement decision. Do not maintain a second queue in this file.

Strategy and product contracts still govern the work: Consumer Google acquisition follows `docs/strategy/analytics/gtm.md` / Organic acquisition aperture; Merchant SMB growth follows `docs/strategy/merchant-plg-growth-v1.md`. Projects state does not grant new production, billing, privacy or external-publication permissions. See `docs/decisions/ADR-014-github-projects-execution-source-of-truth.md`.

<details>
<summary>Historical July 22, 2026 priority prompts — not the current queue</summary>

### July 22 snapshot

1. **Stability**: Monitor Vercel logs after the SSG migration (ADR-005) to confirm timeout errors are resolved.
2. **Test coverage**: 3 pre-existing unit test failures (locale URL routing) need fixing. E2E tests for authenticated user flows (login → try-on → history) are not yet covered.
3. **UI/UX**: Evaluate the brief loading state for authenticated users on tool pages (gate pattern trade-off).
4. **Growth**: Blog content, SEO surfaces, and conversion optimization per `docs/product/product-plan.md`.


</details>
---

## Key File Locations

| Purpose | Path |
|---|---|
| Architecture (source of truth) | `docs/project/architecture.md` |
| Auth config (JWT callback, session callback) | `src/lib/auth.ts` |
| Prisma client (Neon adapter) | `src/lib/prisma.ts` |
| Root layout (SessionProvider, no getServerSession) | `src/app/layout.tsx` |
| Locale layout (setRequestLocale, i18n) | `src/app/[locale]/layout.tsx` |
| SEO helper | `src/lib/seo.ts` |
| Pricing config | `src/config/pricing.ts` |
| Try-on type config | `src/config/try-on-types.ts` |
| Performance logger | `src/lib/performance-logger.ts` |

---

## Testing

- **Unit tests**: `npm run test:unit` (Jest)
- **E2E tests**: `npx playwright test` (Playwright)
- **Build verification**: `npm run build` — check that public pages show ● (SSG), not ƒ (Dynamic)
- **Type checking**: `npx tsc --noEmit`

Always run `tsc --noEmit` and `npm run build` before committing changes to page components or auth configuration.

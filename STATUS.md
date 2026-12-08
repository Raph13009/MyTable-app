# STATUS — app-polish scoped to `/explore`

Coordinator: Cursor agent session. Branch: `polish/explore` (+ worker branches). Reports: `/Users/raphaellevy/Desktop/Apps/MyTable-app-reports/`.

## Scope

Only Explore (map + liste + profil in-map + recherche lieu + brief événement) :

- `app/explore/**`
- `components/explore/**`
- related libs: `lib/exploreLocationSearch.ts`, `lib/geocodeCitySlug.ts`, `lib/chefProfile.ts`, `lib/chefPublicUrl.ts`, `lib/analytics/**` (explore events only)
- e2e/layout tests under `tests/e2e/` for explore

Out of scope: booking forms, admin, chat, email, full-app first-party telemetry DB, knip adoption for whole repo.

## Machine-checkable done

| Goal | Check |
|---|---|
| Maintainable explore | No explore source file > 300 lines except listed+justified in LOG.md; one-line header on every explore file; `npm run test:unit` includes explore-related tests green; `npx tsc --noEmit` clean for app (ignore known pre-existing test-file errors per AGENTS.md) |
| Reuse | Duplicate-helper list empty in clarity report; no copy-paste of map/popup/profile chrome |
| Responsive explore | Playwright layout audit green on VIEWPORTS for `/explore` (+ WebKit iPhone-class when available); no sideways scroll; primary CTAs ≥44px on touch |
| Analytics coverage | Explore interactions have stable `data-area` / existing GA4 events documented; report lists events fired on a real `/explore` visit |
| Human only | Real iPhone: map gesture + bottom sheet + keyboard on location search; taste of gallery/cover |

## Inventory before

See `../MyTable-app-reports/inventory-before.txt` (ExploreMap 1547, ChefProfilePanel 975, ExploreLayout 875, ChefMapPopup 386).

## Worker ownership (no shared files)

| Worker | Worktree / branch | Owns |
|---|---|---|
| clarity | `MyTable-app-clarity` / `polish/explore-clarity` | Split plans + lib explore helpers + phase-2 splits of ExploreMap / ExploreLayout / ChefProfilePanel / ChefMapPopup; docs `docs/ARCHITECTURE-explore.md` |
| design | `MyTable-app-design` / `polish/explore-design` | Small explore UI only: ChefCard, ChefList, FramedPhoto, LocationSearchBar, EmbedLocationSearch, EventBriefModal, ChefInfoButton, ReserveChefButton, `types.ts`; layout-audit harness; tokens notes in `docs/DESIGN-SYSTEM-explore.md`. **Do not edit the 4 large files clarity owns.** |
| analytics | `MyTable-app-analytics` / `polish/explore-analytics` | Explore GA4 / funnel / dwell; `data-area` attributes on small components if needed (coordinate via report if clarity owns the host file) |

## Phase order

1. Parallel phase-1 reports → `clarity.md`, `design.md`, `analytics.md`
2. Merge clarity splits into `polish/explore`, then design layout fixes on remaining issues, then analytics
3. Independent review → verify → owner checklist (coordinator deploys only if asked)

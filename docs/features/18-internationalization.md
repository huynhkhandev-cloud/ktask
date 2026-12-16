# F18. Internationalization

Vietnamese and English in the web app. Status: phase 1 built (UI text in both languages, feature namespaces loaded on demand). Phase 2 below (account locale, translated emails and field errors) and the literal-string lint rule are not built.

## Scope

| In scope | Later (needs API work) | Never translated |
|----------|------------------------|------------------|
| All UI text: navigation, pages, forms, dialogs, empty and error states, toasts, accessibility labels, page titles | Emails and in-app notifications, field validation messages from the API | User content (names, titles, descriptions, comments, wiki), stored enum values, `Ktask` and plan names |

## Language selection

1. The user's saved choice (`ktask.locale` in local storage).
2. The browser language (`vi*` gives `vi`, `en*` gives `en`).
3. `vi`.

A switcher sits in the header next to the theme toggle, on the sign-in pages and in Settings. Changing it applies at once, without reload, and sets `<html lang>`. Storage may be unavailable; the choice then lasts for the visit.

Phase 2: store `locale` on the user (`users.locale`, `PATCH /api/identity/me`) so the choice follows the account and the server can use it.

## Library

`i18next` with `react-i18next`: plurals through `Intl.PluralRules`, interpolation, lazy loading, typed keys. Expect roughly 20 kB gzipped; check the 300 kB initial budget after adding it.

## Files

Each feature owns its text. `shared/` cannot import features, so `app/` composes the resources.

```
app/src/
├── app/i18n/            # init, resource registry, key types
├── shared/lib/i18n/     # locale detection, storage, formatters
├── shared/locales/{vi,en}/common.json
└── features/<name>/locales/{vi,en}.json
```

- One namespace per feature, plus `common` (actions, states, roles, statuses, generic errors) and `shell` (navigation).
- `common` and `shell` ship with the first load. Feature namespaces load with their route.
- Keys describe meaning, not wording: `workItems.form.titleLabel`.

## Rules

- No literal user-facing text in components, including `aria-label`, `title`, `placeholder` and `alt`.
- Never build sentences by joining strings; use one key with placeholders. Use `count` for plurals.
- Components that contain links or bold text use `Trans`; never inject translated HTML.
- Configuration such as `app/navigation.ts` stores keys, not text.
- Enum values (`Developer`, `Trialing`, `InProgress`) stay as they are in requests and storage; translate only for display. An unknown value is shown as is.
- zod form schemas return keys; the form field translates them, so messages change with the language.

## Dates and numbers

One module of formatters taking the active locale, built on `Intl`: date, date and time, relative time, number, percent, file size, currency. Time zone is the browser's. Money from F16 is formatted as VND.

Replace the direct `toLocaleString` and `toLocaleDateString` calls (collaboration panels, audit panel, sign-in methods, projects list, teams panel, user profile). Without a locale argument they follow the browser, not the chosen language. Exported spreadsheets use the same formatters.

## API messages

The API stays English. The web app translates by `code` (`quota_exceeded`, `feature_not_in_plan`, `workspace_access_denied`) and falls back to the server's `error` text when there is no translation.

Phase 2: add an optional `code` and `params` to each entry of `errors[]` in the contracts so field messages can be translated, and render emails in the recipient's `locale` (invitations to unknown addresses use the inviter's). Workspace email templates then need a `locale` in their key.

## Build order

1. Infrastructure, formatters, switcher.
2. `shell`, `common`, auth.
3. Projects, work items, planning, collaboration.
4. Workspaces, notifications, queries, wiki, testing, analytics, metrics.
5. Screens added later (billing, F16 and F17) are translated from the start.
6. Turn on the literal-string lint rule once all screens are done (`eslint-plugin-i18next`, if it supports the ESLint version in use).

## Tests

- `vi` and `en` have the same keys and the same placeholders in every namespace.
- Detection order and persistence.
- Switching language updates visible text, `<html lang>` and date formats.
- Component tests run in `en`.
- Check Vietnamese layouts at 375 px: labels are often longer and need full diacritic support in the display font.

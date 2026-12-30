@AGENTS.md

# Epic Health Care ERP (frontend)

Next.js UI for the Epic Health Care ERP, a modular-monolith Laravel 13 backend for a diagnostic center (separate repo). The backend owns all business rules, validation, totals, permissions and audit; this app only displays and submits. First module: Blood Bank. Backend data flow reference: `modules/BloodBank/workflow.md` in the backend repo.

Next.js 16.4 (`cacheComponents` on), React 19.3, TypeScript (strict), Tailwind CSS v4, npm. Read `node_modules/next/dist/docs/` before using a Next API; this version differs from older training data (e.g. `middleware.ts` is now `proxy.ts`, Node runtime only). Several libraries are on new majors: check installed types/docs before writing code (TanStack Table **v9**, Zod **v4**, `eslint-plugin-boundaries` v7). TanStack Table ships agent docs in `node_modules/@tanstack/react-table/skills/`.

## Stack

| Concern       | Package                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------- |
| UI            | shadcn/ui (`radix-nova`, Radix) in `components/ui`, `lucide-react`, `sonner`; `cn` package         |
| Server state  | `@tanstack/react-query` v5                                                                         |
| HTTP          | `axios` (single instance in `lib/api-client.ts`)                                                   |
| Forms         | `react-hook-form` + `zod` v4 + `@hookform/resolvers`; shadcn `Field` components                    |
| Tables        | `@tanstack/react-table` v9 via `components/data-table`                                             |
| URL state     | `nuqs` (filters, sort, page)                                                                       |
| Dates         | `date-fns` + `@date-fns/tz`                                                                        |
| Search / scan | `cmdk` (shadcn Command); barcode scanners act as keyboards                                         |
| Printing      | Workstation print service (`lib/print-service.ts`); `react-to-print` + `jsbarcode` for HTML labels |
| Charts        | `recharts` via shadcn Chart (not installed yet; add with the first dashboard)                      |
| Lint / format | ESLint (next config) + `eslint-plugin-boundaries`, Prettier + `prettier-plugin-tailwindcss`        |
| Tests         | Vitest + Testing Library + MSW; Playwright for E2E                                                 |

Do not add Redux, Zustand, Formik, NextAuth, moment, lodash or CSS-in-JS. Do not add or change dependencies without approval.

## Architecture

- Client-first: data is fetched in the browser with React Query against the Laravel API. Server Components render layouts and the static shell only. No Next route handlers or Server Actions for business data; Next is not a BFF.
- `next.config.ts` rewrites `/api/:path*` and `/sanctum/:path*` to `API_URL`, so the browser is same-origin with Laravel (first-party cookies, no CORS). Never create `app/api/`; it would shadow the rewrite.
- Business code lives in `modules/{name}/` (kebab-case, mirroring backend modules). `app/` is routing only.
- `cacheComponents`: anything reading request data (`params`, `useSearchParams`, `usePathname`) must sit under `<Suspense>`. `app/(app)/layout.tsx` and `app/(auth)/layout.tsx` already wrap their children, so pages under them may `await params` and use nuqs freely.
- Server → client props must be serializable. Anything holding components (icons, nav config) is composed in a client file (see `app/(app)/_components/app-frame.tsx`).

```
app/
  layout.tsx                            # root: fonts, <Providers>
  (auth)/login/  (auth)/change-password/  # centered-card pages, Suspense-wrapped
  (app)/layout.tsx                      # authenticated area, Suspense boundaries
  (app)/_components/app-frame.tsx       # registers module nav items for AppShell (client)
  (app)/billing/invoices/page.tsx                 # Invoice list
  (app)/billing/invoices/new/page.tsx             # New Invoice Entry (composes Blood Bank's CareOfField into the form's test type slot); sent as multipart with the required Capture Doc photo (`document`)
  (app)/billing/invoices/[invoiceId]/page.tsx     # bill detail + print
  (app)/blood-bank/cases/page.tsx                 # list (cases are opened by Blood Bank bills, never created here)
  (app)/blood-bank/cases/[caseId]/page.tsx        # detail, edit details dialog, Add donor link
  (app)/lab/sample-collection/page.tsx            # Pathology > Sample Collection (lab.sample.view): Collection | Not Collected | Collected, kept in ?tab= and ?invoice=; collect, split, tube labels
  (app)/marketing/discount-beneficiaries/[list]/page.tsx  # Marketing > Discount Beneficiaries: one page per discount reference list (sh.discount_reference.view); /marketing/discount-beneficiaries redirects to the first (or ?list=)
  (app)/marketing/discount-policies/page.tsx      # Marketing > Discount Policies: the discount table (sh.discount_policy.view); Edit opens a popup (sh.discount_policy.manage), no add/delete
  (app)/miscellaneous/sms-logs/page.tsx           # SMS log (sh.sms_log.view)
  (app)/miscellaneous/barcode-labels/page.tsx     # Barcode & Label: GoDEX EZPL designs, add/edit dialog, delete unless in use (sh.barcode_label.view / .manage)
  (app)/diagnostic/configuration/test-items/page.tsx                    # Diagnostic System > Configuration > Exams: exams and services (sh.test_item.view)
  (app)/diagnostic/configuration/test-items/new/page.tsx                # New exam (full-page form, sh.test_item.create)
  (app)/diagnostic/configuration/test-items/[testItemId]/edit/page.tsx  # Edit exam (sh.test_item.update)
  (app)/diagnostic/configuration/test-items/[testItemId]/settings/page.tsx  # Exam Additional Settings (sh.test_item.view; saves with .update): tabs Sample & Report | Vacuette & Needle | Sample Collections, kept in ?tab=
  (app)/diagnostic/configuration/consumables/page.tsx                    # Consumables: list, add/edit dialog (sh.test_item.*); containers coded C0001…, needles NDL + reserved codes, kept out of Exams
  (app)/diagnostic/configuration/sample-types/page.tsx                   # Sample Types (S0001…), Report Groups: list, add/edit dialog (sh.test_item.*); same shape under report-groups/
  (app)/diagnostic/configuration/urgent-delivery-items/page.tsx           # Urgent Delivery: list, add/edit dialog (sh.test_item.*); coded DC + rate, kept out of Exams
  (app)/diagnostic/configuration/departments/page.tsx                   # Departments: list, add/edit dialog (sh.department.*)
proxy.ts                                # optimistic session-cookie redirect only
modules/
  shared/                               # mirrors backend Shared
    auth/                               # useMe, login, logout, password, sessions, AuthGate, GuestGate, UserMenu
    rbac/                               # useCan, <Can>, <RequirePermission>
    billing/                            # nav (Billing group), invoices/: bill form, list, detail, print, quote totals; discount-references/: the Discount Beneficiaries lists
    notification/                       # enums (SmsStatus, SmsPurpose), sms-logs/: SMS log list (refreshes while any row is queued)
    printing/                           # enums (BarcodeLabelType), barcode-labels/: the label designs list + dialog
    marketing/                          # nav (Marketing group): Discount Beneficiaries (the discount reference lists), …
    miscellaneous/                      # nav (Miscellaneous group): screens of no business module
    diagnostic/                         # nav (Diagnostic System group): Configuration > Exams, Consumables, Urgent Delivery, Sample Types, Report Groups, Departments
    test-catalog/                       # enums, the bill's test item lookup; test-items/: Exams list + full-page form; test-item-settings/: an exam's Additional Settings tabs; departments/: list + dialog; consumables/, urgent-delivery-items/, sample-types/, report-groups/: list + dialog
    layout/                             # AppShell (sidebar-07), NavMain, breadcrumbs, NavItem type
    patient/                            # patient lookup, PatientCombobox
  blood-bank/
    {resource}/                         # cases (reference implementation), component-types, …
      api.ts                            # endpoint functions; the only place that calls apiClient
      queries.ts                        # query-key factory + useXxx / mutation hooks
      schemas.ts                        # zod form schemas
      types.ts                          # API resource types, allowed filters/sorts
      error-messages.ts                 # backend error code → UI text
      components/                       # resource-specific components
    enums.ts                            # mirrors backend PHP enums
    permissions.ts                      # mirrors backend bb.* permission enum
  lab/                                  # Pathology (backend modules/Lab): nav, enums, permissions (lab.*); samples/: Sample Collection
    nav.ts                              # one sidebar parent item (icon) with permissioned sub-items (links or groups of links)
components/
  ui/                                   # shadcn generated; edit sparingly
  data-table/                           # DataTable, pagination, column helper, useListParams
  providers.tsx  form.tsx  logo.tsx  page-loader.tsx  page-header.tsx  confirm-dialog.tsx  reason-dialog.tsx
  money.tsx  date-time.tsx  forbidden.tsx  query-error.tsx  label-print-flow.tsx
  form-controls.tsx  phone-lookup.tsx   # labelled RHF controls (any FormProvider), Enter-to-search phone lookup
  camera-capture-dialog.tsx             # webcam photo (live view → Capture → Retake / OK / rotate clockwise), no library
hooks/                                  # generic hooks (use-filter-input, use-debounced-value, use-mobile)
lib/
  api-client.ts  api-error.ts  api-types.ts  query-client.ts  form-errors.ts
  dirty-values.ts  format.ts  route-params.ts  env.ts  utils.ts  print-service.ts
  form-data.ts                          # body → multipart in Laravel bracket notation (requests carrying a file)
  form-schemas.ts  age-dob.ts            # shared zod field helpers, age <-> date of birth
tests/e2e/
```

`modules/blood-bank/cases` is the reference CRUD implementation. Copy its shape for new resources.

### Boundary rules (enforced by eslint-plugin-boundaries; do not break)

1. A business module may import `modules/shared`, `components`, `hooks`, `lib`, never another business module.
2. `modules/shared` imports only `components`, `hooks`, `lib`, never a business module.
3. `components` imports only `hooks` and `lib`; `hooks` only `lib`. Anything needing auth/RBAC lives in `modules/shared`.
4. `app/` pages compose module components; they contain no fetching, forms or business logic.
5. Something every module needs (print flow, reason dialog, money display) goes in `shared`/`components`, not copied per module.
6. Files under `components/` and `app/` may not import `axios` or `@/lib/api-client` (except `components/providers.tsx`).

## Auth (Laravel Sanctum, session cookie)

Endpoints live in the backend's `modules/Shared/Routes/api.php` (`auth` prefix).

- Laravel owns the session (httpOnly cookie, database driver) and the branch. No tokens in JS, no `localStorage` for auth, no NextAuth.
- `apiClient` uses `withCredentials: true` and `withXSRFToken: true`. Every POST/PUT/DELETE needs the CSRF cookie, so `fetchLoginBranches` and `login` call `GET /sanctum/csrf-cookie` first.
- Login is one form. On username blur: `POST /api/auth/login-branches` (`username`) → `Branch[]` (empty for unknown/inactive/locked accounts; throttled 10/min per IP, so never per keystroke). One branch is auto-selected. Then `POST /api/auth/login` (`username`, `password`, `branch_id`) → `Me`.
- The branch is fixed for the session. There is no switch-branch endpoint; working in another branch means signing out and in again.
- `Me` = `{ user: { id, employee_id, name, username, designation }, branch, permissions, is_super_admin, must_change_password }`.
- `must_change_password`: the backend answers every other route with `403 PASSWORD_CHANGE_REQUIRED` until `PUT /api/auth/password` (`current_password`, `password`, `password_confirmation`) succeeds. `AuthGate` and the login form send the user to `/change-password`. A successful change signs out the user's other sessions.
- Logout: `POST /api/auth/logout` (204). Login and logout `queryClient.clear()` (all data is branch-scoped), then seed `authKeys.me()`.
- Own sessions: `GET /api/auth/sessions`, `DELETE /api/auth/sessions/{id}`, `DELETE /api/auth/sessions` (others; returns `{ revoked }`). Hooks exist in `auth/queries.ts`; no screen yet.
- Login error codes: `INVALID_CREDENTIALS` (401), `ACCOUNT_LOCKED` (423, `locked_until` in `error.context`), `ACCOUNT_INACTIVE` (403), `BRANCH_ACCESS_DENIED` (403), `TOO_MANY_ATTEMPTS` (429), `VALIDATION_FAILED` on `branch_id`.
- Interceptor: `UNAUTHENTICATED` or `BRANCH_INACTIVE` (both 401; the backend ends the session when the branch is deactivated) → clear cache, redirect to `/login?next=…`, except on the `/api/auth/me` probe, where they mean "logged out". Other 401s (`INVALID_CREDENTIALS`) go to the form. `419` → refetch CSRF cookie and retry once. Everything becomes a typed `ApiError` (`status`, `code`, `errors`, `context` = extra body keys).
- Post-login redirects go through `safeNextPath` (same-origin paths only).
- `proxy.ts` only redirects when the `SESSION_COOKIE` cookie is missing (Laravel derives it from `APP_NAME`: `epic-erp-session`). It is UX, not security; Laravel authorizes every request and `AuthGate` handles expired sessions.
- `GuestGate` wraps the login page: a logged-in user goes to `next` or the dashboard (or `/change-password` when pending). It asks `/api/auth/me`; never redirect away from `/login` in `proxy.ts`, because guests get a session cookie too and it would loop.

## RBAC

The backend decides; the frontend reflects. Never re-implement Policy or status rules in the UI.

- `useMe()` (`staleTime: Infinity`) returns user, the session branch, `is_super_admin`, `must_change_password`, and `permissions` for that branch.
- `useCan(permission)` / `<Can permission>` hide actions. Permission names come from each module's `permissions.ts` (`as const`), never string literals.
- Sidebar follows shadcn **sidebar-07**: each module exports one `NavItem` from `nav.ts` (title, lucide icon, `items` = sub-links each with a `permission`); register it in `app/(app)/_components/app-frame.tsx`. Parents expand into a sub menu with the left guide line; in icon-collapsed mode they open a dropdown. A sub item may be a `NavGroup` (`title` + `items` of links, no deeper nesting): a third level that collapses on its own and opens by itself on one of its pages, shown in the icon-mode dropdown as a labelled section, and in the breadcrumb between module and page. Links without permission are hidden, and a group or parent with no visible links disappears.
- The header shows breadcrumbs built from the URL and the nav config (module → page → remaining segments). Record pages replace the raw id with a readable label via `useBreadcrumbLabel(String(id), record?.case_no)` from `modules/shared/layout/breadcrumbs`.
- Every protected page wraps its content in `<RequirePermission>` (403 screen), because hiding a link does not protect a URL.
- Record-level actions use the `abilities` object the backend Resource returns (e.g. `record.abilities.cancel`), computed from its Policies (branch check, status, reprint rights). Prefer `abilities` over `useCan` whenever a record is involved.
- Roles are not checked in the UI. Super admin is only `is_super_admin` from `/me`.

## CRUD flow

Page → module component → `queries.ts` hook → `api.ts` → `apiClient` → Laravel → `{ data, meta }`.

- **List**: `useListParams()` keeps `page`, `per_page`, `sort` in the URL; filters use their own `useQueryStates` and call `resetPage()` on change. Hook params map to Spatie query-builder params (`filter[status]=open`, `sort=-created_at`, `include=patient`); `serializeParams` drops empty values. Use only filters/sorts/includes the backend allows (declare them in `types.ts`). `DataTable` renders server-side pages: column ids equal API sort fields, define columns at module scope with `dataTableColumnHelper<T>()`.
- **Create / update**: RHF + `zodResolver(schema)` + `Controller` with shadcn `Field`/`FieldError`. Update sends `PATCH` with `pickDirty(values, formState.dirtyFields)` only. Optional text fields are `""` in the form and `emptyToNull` in `api.ts`. On success: invalidate list and detail keys, toast, navigate.
- **Enter key in forms**: Enter moves focus to the next field; only Enter on the last field submits. Always render `<Form>` from `@/components/form`, never a raw `<form>` (lint error). It skips disabled/hidden fields and won't submit while the submit button is disabled. Checkboxes, radios and switches are fields: Enter moves on, Space toggles. Enter keeps its native meaning in a textarea (new line), on buttons, and inside open selects/combobox lists/popovers (barcode scans in a search box still work). Mark any other element that must handle Enter itself with `data-enter-key="native"`, and a field Enter should pass by (still a Tab stop) with `data-enter-skip` (the bill's Delivery status: Enter goes from Item ID to the next row's). Keep fields in the DOM in the order users fill them, with the submit button last.
- **Lookup fields search on Enter, never while typing** (patient contact no, doctor code/name, employee code/name, test item ID/name, any field that finds a record): typing sends no request (no debounce, no minimum length). Enter on typed text calls the lookup API; while it runs, a spinner shows inside the field (right addon), no popup opens, and the focus stays put (Enter again does nothing until the answer arrives). Only the answer opens the results under the field: Up/Down move, Enter picks, Escape closes. An empty result says "No data found." and Enter then moves on to the next field; a failed one says so and Enter retries. Enter on an empty field, or on one already holding a picked record, just moves to the next field; editing a picked value clears the pick. Where a record pairs a code with a name, both fields search. Every API search input follows this pattern: build it with `components/autocomplete-input.tsx`, never a hand-rolled popup or spinner (`onSearch` sets the search term held in `useState`, the query hook is `enabled` only for a non-empty term, and Enter on the same term refetches; pass `picked`, `loading`, `error`, and `searchEnabled={false}` without the search permission). Phone lookups are the exception to "No data found.": an unknown number is ordinary, so with no match no popup ever appears and the focus moves straight on to the next field once the spinner stops (`emptyMovesOn`), and the record is registered as new. Phone lookups (bill contact no, Add donor) use `PhoneLookupControl` from `components/phone-lookup.tsx`: the number's records are listed with "New …" first (a number may be shared, so none is assumed; donors already on the case show but can't be picked), and a picked one shows as `LinkedRecord` with a "Change" button. Bill test rows: a new bill starts with `INVOICE_TEST_ROWS` (8) rows; a row is cleared (Clear row), never removed, and Add Vacuette keeps the count. Eight rows show, more scroll under a sticky header. Rows fill in order: a row with a picked test and the first row without one take input, the empty rows after it are locked (Item ID read-only, no Tab or Enter stop), so no row in the middle is skipped. The quantity is always read-only and every line is sent as `quantity: 1` (`billedLines`). Picking a test moves on to the next row, adding one after the last; "Add row" appends an empty row and focuses the first open one; Enter on an empty row goes from the item name straight past the row (no new row). The lines table uses `dense-controls` (the usual 28px inputs, 4px side padding, no line between rows, a little space under the header line). Rows without a picked test (empty, or with typed text never picked) are ignored on save; only picked tests are sent, and the bill needs at least one. List-page text filters (search, invoice no, `ScanFilter` in `components/list-filters.tsx`) are applied only on Enter or when the input is left, never while typing: wire them with `useFilterInput` from `hooks/use-filter-input.ts`.
- **No browser autofill, anywhere**: the browser's own dropdowns (earlier entries, saved addresses/contacts, password managers) steal Arrow and Enter from the keyboard flow, so every text field has them off. `Input`, `Textarea` and `CommandInput` always apply `hooks/use-no-autofill.ts`:
  - At rest `autocomplete="off"`: the only value that stops Chrome saving and listing earlier entries (any other value, e.g. `"nope"`, counts as "on").
  - On every focus a fresh random DOM `name` plus `autocomplete="one-time-code"`, back to `"off"` on blur: Chrome ignores `"off"` for address autofill on name/phone/address fields, and with an unrecognized token (`"nope"`) still offers saved contact values once typed text matches one; a recognized non-address type it never fills stops both. The fresh name matches no saved entry.
  - Password-manager opt-outs (`data-1p-ignore`, `data-lpignore`, `data-bwignore`, `data-form-type="other"`); `Form` keeps `autoComplete="off"`.
  - Caller `autoComplete`/`name` props are ignored: never set them, never use a raw `<input>`/`<textarea>`, and route any new text-input primitive through `useNoAutofillRef` + `noAutofillProps`.
- **Errors**: branch on `code`, never `message`. `applyServerErrors(error, form.setError)` maps `VALIDATION_FAILED`; otherwise `toast.error(errorMessage(error, moduleErrorMessages))`. Failed queries render `<QueryError>` (403 → `<Forbidden>`).
- **Delete**: there are no hard deletes. Use status actions (cancel, deactivate, discard) behind `ConfirmDialog`, or `ReasonDialog` where the backend requires a reason.
- **State transitions**: one mutation hook and endpoint per backend Action (`useCancelCase` → `POST /api/blood-bank/cases/{id}/cancel`). Show the button only when `abilities` allows it. After success, invalidate every affected key (e.g. unit, case, unit movements).
- **Versioned records** (test results, crossmatches): no edit. "Amend" opens a dialog requiring `amendment_reason`; show version history.
- **Printing**: call the print-log endpoint first; on `REPRINT_REASON_REQUIRED` open `ReasonDialog` and retry; print only after the log succeeds. `components/label-print-flow.tsx` does this: `useLoggedLabelPrint` (log + reason dialog, then an `onLogged` callback) and `useRawLabelPrintFlow` (the same, then the returned `label_command`s go to the print service as one job). Labels are never rendered on the client; the backend's label template is the single source of truth.
- **Print service**: a Windows service on each workstation (`http://127.0.0.1:9555`, repo `../services/Print service`) prints silently on the printer named in the `X-Printer-Name` header. All calls go through `lib/print-service.ts` (plain `fetch`, browser only, not `apiClient`): `printCompatibilityReport(pdf, { jobName })` (`POST /print/pdf?exactSize=true` → `REPORT_PRINTER`) and `printBarcodeLabels(ezpl, { jobName })` (`POST /print/raw`, raw GoDEX EZPL text → `BARCODE_PRINTER`, sample labels) and `printBagLabels(ezpl, { jobName })` (same, → `LABEL_PRINTER`, bag and component labels). URL, key and printer names come from `NEXT_PUBLIC_*` env via `lib/public-env.ts`. Label commands come from the backend (`label_command`); send them exactly as received (keep `\r\n`, no trimming), several labels concatenated into one job. The print is already logged when the service is called, so on failure show `printServiceErrorText(error, target)` and let the user reprint (with a reason) rather than retrying silently.
- **Bag / component labels**: the Label buttons call `/bag-labels` / `/unit-labels` and print each item's `label_command` in response order.
- **Sample labels**: Collect (`POST /cases/{id}/samples`) logs the new samples' labels itself and returns their `label_command`s; print those in `collected_sample_ids` order and never call `/sample-labels` after Collect (that would be a reprint). The Label buttons call `/sample-labels` and print the returned commands.
- Query keys come from a per-resource factory prefixed by module: `caseKeys.all = ["blood-bank", "cases"]`, `.lists()`, `.list(params)`, `.detail(id)`.
- Route ids: `parseRouteId((await params).caseId)` and `notFound()` on null; pass the number to the module component.

## Conventions

- TypeScript strict with `noUncheckedIndexedAccess`; no `any`, no non-null `!` (both are lint errors).
- API types and form fields use the backend's `snake_case` keys as-is; no case-mapping layer. Types are hand-written in `types.ts` until the backend publishes an OpenAPI spec.
- Files kebab-case (`case-form.tsx`), components PascalCase, hooks `useXxx`. Named exports, except where Next requires default (`page`, `layout`, `error`, …).
- `"use client"` only on interactive leaves, not on layouts or whole pages.
- Components never call `axios`/`fetch`; always go through the module's `queries.ts`.
- Enums: `as const` object + derived union type, values copied exactly from the backend PHP enum, plus a `Record<Enum, string>` label map. No TS `enum`, no magic strings for statuses, types or permissions.
- Money: integer paisa everywhere in state and payloads. Display with `<Money paisa>` / `formatTaka`. Never compute totals in the UI; show the server's.
- Age: show only its largest unit, everywhere: `78Y`; under a year `5M`; under a month `22D`. Use the server's `age_label` when the response has one, otherwise `formatPatientAge(patient)` / `formatAge(years)` from `@/modules/shared/patient/format`. Never build an age string by hand (no `${age}y`).
- Dates: API sends ISO 8601; display in `Asia/Dhaka` via `<DateTime>` / `lib/format.ts`. Send ISO strings back.
- Human-facing numbers (`case_no`, `unit_no`, `invoice_no`) come from the API; never generate them in the UI.
- Styling: Tailwind utilities and shadcn tokens (`bg-background`, `text-muted-foreground`); merge classes with `cn()` from `@/lib/utils`. Icons in buttons use `data-icon="inline-start|inline-end"`. No inline styles, no hardcoded colors; colors follow "Brand colors" below.
- Check `components/`, `components/ui` and `modules/shared` for an existing component before writing a new one. Add shadcn components with `npx shadcn@latest add <name>`.
- Branding: use `<Logo>` (full wordmark, size by height) or `<LogoMark>` (square "E" for tight spots) from `@/components/logo`; never reference the image files directly. On the dark sidebar pass `onSidebar`, which draws it all white. Source: `public/assets/images/default/epic_logo.png`; `epic_mark.png` and `app/icon.png` (favicon) are cropped from it.
- Display-only values laid out like a field use `<ReadonlyInput>` (white like any input, just not editable; not a Tab or Enter stop), never a disabled input: disabled (greyed) is for a field that is locked for now.
- Buttons: action buttons (save, cancel, page and dialog actions) use the default size, a bit higher than an input (36 px to 28 px); `sm` and the icon sizes are for tables, filters, toolbars and rows of inputs. A button that is a field (combobox trigger) sets `h-7`.
- Loading states: `<PageLoader>` (animated Epic logo, full screen) only for page-level waits such as the session check and app-shell Suspense; `Skeleton` for content inside a page; `Spinner` inside buttons and inputs.
- UI text is English.
- "Exam" is screen text only: the backend's test items are labelled "Exam(s)" in the UI, but code, types, query keys, API paths and URLs all say test items (`test-items`, `TestItemRecord`).
- `process.env` only in `next.config.ts`, `lib/env.ts` (server-only, zod-validated), `lib/public-env.ts` (`NEXT_PUBLIC_*`, browser-visible) and test configs.
- Prettier style: no semicolons, double quotes, trailing commas (es5). Run `npm run format` before finishing.

## Brand colors

Every color in the UI comes from the Epic brand palette. Tailwind v4 is CSS-first: there is no `tailwind.config.js`, and the palette is defined only in `app/globals.css`, in two layers.

1. **Brand scales** (`@theme static`), usable as utilities:

   | Name                                   | Values                                                                                                                              |
   | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
   | `primary-50` … `-900`                  | Epic green, `primary-500` = `#007A48`                                                                                               |
   | `secondary-50/200/300/350/400/500/700` | dark teal, `secondary-500` = `#0E3B43` (sidebar), `secondary-400` = `#1F5762` (buttons), `secondary-350` = `#2F7280` (button hover) |
   | `accent-50/100/500/700`                | gold, `accent-500` = `#E0A526`                                                                                                      |
   | `surface`, `canvas`, `line`            | `#FFFFFF` (cards, popovers, inputs, page header), `#F7F9F8` (the page body behind them), `#DDE5E1` (borders, inputs)                |
   | `ink`, `ink-body`, `ink-muted`         | `#1A2421` (headings, strong text), `#3F4A46` (body text), `#5F6B66` (secondary text)                                                |
   | `danger`, `warning`, `info`            | `#C53030`, `#D97706`, `#2563EB`                                                                                                     |

2. **shadcn semantic tokens** (`:root`) mapped onto those scales: `background` / `card` / `popover` = surface (white), `foreground` = ink, `muted-foreground` = ink-muted, `border` / `input` = line, `ring` = secondary-400, `primary` = secondary-400 (action buttons, `primary-hover` = secondary-350), `secondary` = secondary-500 (white text), `accent` = primary-50 (shadcn's hover / highlight background), `destructive` = danger, `success` = primary-500, `warning`, `info`, the sidebar (secondary-500 with secondary-200 text, active item secondary-400 / white, `sidebar-marker` = accent-500 for the current page only) and `chart-1…5`.

Rules:

- **Semantic token first.** Use `bg-primary` / `text-primary-foreground` for the main action, `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, and `destructive` / `success` / `warning` / `info` for status (Badge variants, `ChoiceGroup` tones). They also carry the `.dark` values; the scales do not.
- **Scale shades only where no semantic token fits:** a tint or emphasis such as `bg-primary-50` for a selected row, `text-primary-700` on a light green background, `bg-secondary-500` for a dark band, `bg-accent-100` / `text-accent-700` for a highlight. Gold (`accent-500`) is an accent: small marks that draw the eye, never large areas or body text.
- **Status means meaning, not hue:** red only for destructive / failed / invalid, amber (`warning`) for pending or attention, green (`success`) for done or accepted, blue (`info`) for neutral information.
- **Never** use Tailwind's default palette (`green-600`, `red-500`, `amber-…`, `gray-…`), hex / rgb / oklch values, arbitrary colors (`bg-[#…]`) or inline `style` colors in components. The only exception is the logo artwork (`components/logo.tsx`, `components/page-loader.tsx`), which keeps the logo's own colors.
- **A color the palette lacks** is added to `app/globals.css` (scale or semantic token, with its `.dark` value when semantic) and to the table above first, then used by name. Never change a brand value without the brand owner's say-so.
- shadcn components in `components/ui` read the semantic tokens; restyle them through the tokens, not by editing color classes in the component.

## Testing

- Unit tests sit next to the file (`schemas.test.ts`). Only test behavior: zod schemas that encode rules, error-code handling (`VALIDATION_FAILED` → field errors, `REPRINT_REASON_REQUIRED` → reason dialog), permission/abilities gating, query invalidation after mutations, security helpers. Mock the API with MSW.
- E2E (Playwright, `tests/e2e/`) covers key flows only, e.g. login + branch → open case → patient sample → crossmatch → issue unit. Needs the backend running.
- No snapshot tests, no tests of markup, styling or shadcn components.
- Don't add tests for every change by default; if unsure whether a test is worth it, ask.

## Commands

- Dev: `npm run dev` (backend: `php artisan serve`; copy `.env.example` to `.env.local` and set `API_URL`, `SESSION_COOKIE`)
- Build: `npm run build` (catches missing Suspense boundaries that dev does not)
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Format: `npm run format` / `npm run format:check`
- Tests: `npm test` / `npm run test:e2e` (first run: `npx playwright install chromium`)

## Adding a module

Create `modules/{name}/` with `enums.ts`, `permissions.ts` (mirroring the backend permission enum), `nav.ts`, and one folder per resource (`api.ts`, `queries.ts`, `schemas.ts`, `types.ts`, `error-messages.ts`, `components/`). Add routes under `app/(app)/{name}/` wrapped in `<RequirePermission>`, and add its nav item to `app/(app)/_components/app-frame.tsx`. The boundaries config picks up `modules/*` automatically.

## Backend contract

The backend repo is checked out at `../backend`; read its routes, Data classes, Resources and exceptions instead of guessing.

Confirmed from the backend: auth endpoints and `Me` shape (see Auth), error rendering in `bootstrap/app.php` (`UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404, `CSRF_TOKEN_MISMATCH` 419, `TOO_MANY_ATTEMPTS` 429, `VALIDATION_FAILED` 422, domain exceptions add their `context()` keys), and Shared permissions (`sh.user.*`, `sh.role.*`).

Also confirmed: every paginated collection returns `meta = { page_index (zero-based), page_size, page_count, row_count }` (`SharedServiceProvider::bootPagination`); the request stays one-based `page` + `per_page`. Blood Bank routes are `GET /api/blood-bank/cases`, `GET/PATCH /cases/{id}`, `POST /cases/{id}/donors`, `GET /donors?filter[search]=` (permissions `bb.case.view`, `bb.case.update`, `bb.donor.view`); cases are opened by `POST /api/billing/invoices` with Blood Bank items (`sh.billing.create`); case request/response shapes are in `modules/blood-bank/api_reference.md`. Patient search is `GET /api/patients?filter[search]=…` (`sh.patient.view`).

Not in the backend yet: `abilities` on Resources, case update/cancel endpoints, and lookups for test items, doctors, staff and component types (the case form takes raw IDs for these until they exist).

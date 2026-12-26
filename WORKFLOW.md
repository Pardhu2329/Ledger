# Expense Tracker — Complete Workflow & Operations Guide

> **Project:** Expense Tracker (`expense-tracker`)  
> **Folder:** `P:\projects\Expense tracker`  
> **Platform:** Windows (PowerShell / Command Prompt)  
> **Scope:** Startup → load → every click/keystroke → API/database → charts/filters/export → shutdown.

> **Secrets policy:** No passwords or real credentials appear in this file. Real credentials live only in:
> - `P:\projects\Expense tracker\.env` — read by the app, gitignored.
> - `P:\projects\Expense tracker secrets\PASSWORDS.txt` — outside the project folder, NTFS-restricted to the current Windows user + SYSTEM.
>
> Never copy them into the repository, chat, or screenshots.

---

## Contents

1. [Project at a glance](#1-project-at-a-glance)
2. [Original style and how it evolved](#2-original-style-and-how-it-evolved)
3. [Tools and technology used](#3-tools-and-technology-used)
4. [File map](#4-file-map)
5. [Configuration and secrets](#5-configuration-and-secrets)
6. [Database schema and migration](#6-database-schema-and-migration)
7. [Starting the application](#7-starting-the-application)
8. [First page load in the browser](#8-first-page-load-in-the-browser)
9. [Rendering and calculations](#9-rendering-and-calculations)
10. [Every click, keystroke, and interaction](#10-every-click-keystroke-and-interaction)
11. [Backend API reference and data flow](#11-backend-api-reference-and-data-flow)
12. [Styling, themes, responsiveness, accessibility](#12-styling-themes-responsiveness-accessibility)
13. [Live mode vs Demo mode vs static file](#13-live-mode-vs-demo-mode-vs-static-file)
14. [End-to-end walkthrough](#14-end-to-end-walkthrough)
15. [Stopping the application](#15-stopping-the-application)
16. [Troubleshooting](#16-troubleshooting)
17. [Verification and test history](#17-verification-and-test-history)
18. [Security and Git push checklist](#18-security-and-git-push-checklist)
19. [Quick reference](#19-quick-reference)

---

## 1. Project at a glance

A focused income/expense tracker with two layers:

- **Front end:** `index.html`, `style.css`, `script.js` — vanilla HTML/CSS/JS, no framework, bundler, or external runtime requests.
- **Back end:** `server.js`, `db.js` — Express 5 + pooled `mysql2` against MySQL 8.

The UI follows the author's original **Expense Tracker** project (green header + balance card, gray panels, red expense rows, Raleway + Red Hat Text, income/expense, edit/cancel/delete, custom currency, localStorage). Added in the same visual language:

- **Dark mode** toggle with persisted palette.
- **Charts:** Income vs Expenses bars + Spending by Category donut.
- **Categories:** Food, Transport, Shopping, Bills, Leisure, Salary, Other.
- **Category filter chips** with counts.
- **Search** across name/category/type.
- **Sort** (oldest, newest, amount high/low, name A–Z).
- **CSV export** of all transactions in the active sort order.

| Situation | Mode | Data |
| --- | --- | --- |
| Express + reachable MySQL | **Live mode · MySQL** | `transactions` table via `/transactions` |
| Express + unreachable MySQL | **Demo mode · saved in this browser** | `localStorage` |
| Static host or direct `file://` | **Demo mode · saved in this browser** | `localStorage`, zero HTTP requests |
| Live load then failed `GET /transactions` | Demo fallback for display | `localStorage` |
| Live write failure | Error toast; edit/add form preserved; delete rolls back | MySQL remains source of truth |

Key values:

- Port `3000`; DB `expense_tracker`; table `transactions`; app user `expense_tracker_app@localhost`.
- Currencies: `$` (default), `₹`, `€`, `£`.
- Demo samples (mirroring the original report): Snacks `−100` (Food), Food `−400` (Food), Travelling `−500` (Transport), Pocket money `+2000` (Other) → balance `$1,000.00`; expenses `$1,000`; income `$2,000`.
- Limits: name 1–80 chars; amount positive, ≤ `99,999,999.99`, rounded to 2 decimals; type `income|expense`; category enum listed above.
- Chart rule: charts always summarize the **full dataset**; search/category filters affect only the visible transaction list. CSV exports **all** rows in the active sort order (ignoring search/category).

---

## 2. Original style and how it evolved

The original reference files and report used during the restyle were removed from the repository. Their design cues remain translated into the current app:

| Original cue | Implementation |
| --- | --- |
| Green `#1C8D73` surfaces | `--green: #1a846c`; `--green-hover` `#094d3d` light / `#0c5a49` dark |
| Red `#E6425E` expense surface | `--red: #d63350`; hover `#9e1028` light / `#a5213b` dark |
| Gray `#d4d4d4` panels | `--panel` `#d4d4d4` light / `#1c2a25` dark |
| Raleway / Red Hat Text | Self-hosted variable `woff2` subsets + OFL texts |
| Font Awesome icons | Inline SVG pencil/trash/sun/moon/search/download/toast icons |
| Flat, square edges | `border-radius: 0` on controls/panels/rows/toasts |
| 400px column | Container now 960px desktop with a balanced left form / right insights grid, 620px stacked tablet, fluid mobile |
| Green income / red expense rows | Preserved; row includes category tag |
| Red negative balance | `.top_card.negative` switches to `--red` |
| Currency customization | Accessible `<select>` in balance card (`$`, `₹`, `€`, `£`) |
| Edit / Cancel Edit / Delete | Preserved with category, charts, inline validation, Undo |
| New features | Dark theme, charts, category select + chips, search, sort, CSV — built from the same tokens/fonts/shapes |

**Contrast note:** original `#1C8D73`/`#E6425E` with white text measure 4.11:1 / 3.96:1, below AA for small text. The nearby `#1A846C` (4.60:1) and `#D63350` (4.72:1) preserve the identity while passing contrast. Dark mode uses separate AA-checked tokens.

---

## 3. Tools and technology used

| Tool / library | Role |
| --- | --- |
| Node.js `v22.11.0` (requires `>=18`), npm `10.9.0` | Runtime / package manager |
| Express `^5.1.0` | HTTP routes, JSON/urlencoded parsing, file serving |
| `mysql2` `^3.14.0` | MySQL pool, callbacks/promises |
| `dotenv` `^16.4.7` | Loads `.env` |
| MySQL Community Server `8.0.42` (service `MySQL80`) | Database |
| `mysql.exe` | `C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe` (not on PATH) |
| Raleway / Red Hat Text | Self-hosted variable fonts (Latin + Latin-ext, OFL) |
| Raleway + Red Hat license files | `fonts/OFL-Raleway.txt`, `fonts/OFL-RedHatText.txt` |
| Chrome 159 headless + CDP | Click simulations, live DOM assertions, screenshots, downloads |
| axe-core 4.10.2 | Accessibility audit (10 states, light + dark) |
| Lighthouse 12.8.2 | Mobile performance/accessibility/best-practices/SEO |
| Python 3.13 + PyMuPDF (`fitz`) | Reading the original report for style/feature reference |
| robocopy, icacls, PowerShell | Project move, private folder ACLs, checks |
| Temporary Node test scripts | Kept in system temp, not in repo |

Not used: React/Vue/Angular, Vite/Webpack, Tailwind/Bootstrap/jQuery, chart library, icon CDN, Google Fonts runtime, service worker, or background daemon.

Dependencies (`package.json`): `dotenv`, `express`, `mysql2`. Scripts: `npm start` → `node server.js`, `npm run dev` → `node --watch server.js`, `npm run check` → syntax checks on `server.js`, `db.js`, `script.js`.

---

## 4. File map

### Runtime / docs (deployable)

| Path | Contents |
| --- | --- |
| `index.html` | Meta, font preloads, inline theme bootstrap, header + theme toggle, balance, form (Name/Type/Category/Amount), Insights charts, transactions toolbar/filters/list, footer, toast region |
| `style.css` | `@font-face`, light + `[data-theme="dark"]` tokens, charts, toolbar/chips, transaction cards, toast, responsive + reduced-motion rules |
| `script.js` | State, theme/currency storage, API+demo load, charts, filters/search/sort, CSV, form validation, add/edit/cancel/delete/undo/reset, toasts |
| `server.js` | Express app, DB health gate + `expense-api` meta, asset allowlist, `/transactions` CRUD, validation, error middleware |
| `db.js` | `mysql2` pool + startup connection check |
| `setup.sql` | Creates `expense_tracker` + `transactions` (with category enum) |
| `package.json` / `package-lock.json` | Dependencies and scripts |
| `.env.example` | Template: port, host, port, app user, placeholder password, database |
| `.gitignore` | `node_modules/`, `.env`, `.env.*` (except `.env.example`), `.setup-app-user.sql`, logs, `.secrets*`, `secrets*`, `SECRETS*`, `PASSWORDS*`, `Passwords*`, `passwords*`, `*.pem`, `*.key`, OS files |
| `fonts/` | `raleway-latin*.woff2`, `red-hat-text-latin*.woff2`, `OFL-Raleway.txt`, `OFL-RedHatText.txt` |
| `screenshots/` | `expense-tracker-desktop.png` (light), `expense-tracker-dark.png`, `expense-tracker-mobile.png` |
| `README.md` | Portfolio overview + setup + API + verification |
| `WORKFLOW.md` | This guide |

### Local/private (never committed)

| Path | Note |
| --- | --- |
| `.env` | Live DB credentials, gitignored |
| `P:\projects\Expense tracker secrets\PASSWORDS.txt` | App DB credentials + root-password placeholder note; outside repo, ACL restricted |
| `node_modules/` | Installed packages; gitignored |

### Editor config

`.vscode/settings.json` — SQLTools profile: localhost:3306, user `root`, database `expense_tracker` (no password stored). It is committed with the repository; `.env` and `node_modules/` are not.

---

## 5. Configuration and secrets

### `.env`

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=expense_tracker_app
DB_PASSWORD=<secret — only in local .env>
DB_NAME=expense_tracker
```

- Loaded by `dotenv` in `server.js` and `db.js`.
- `PORT` falls back to 3000; `db.js` defaults to `localhost:3306`, user `root`, empty password, database `expense_tracker`.
- Never commit, print, or paste the password.

### Private password file

- **`P:\projects\Expense tracker secrets\PASSWORDS.txt`** — sibling folder outside Git; contains the 32-character app-user password + connection details and a placeholder note for the root password (known only to the author).
- Folder ACL: inheritance removed; `LAPTOP-T11NP1P5\PARDHU` and `NT AUTHORITY\SYSTEM` only (Full Control); file inherits those ACEs.
- `.gitignore` blocks secret filenames as a second layer. Any program/AI running as the same Windows user can still read local files it is pointed at — never point other tools at the secrets folder.

---

## 6. Database schema and migration

### Table `transactions` (current)

```sql
CREATE DATABASE IF NOT EXISTS expense_tracker
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE expense_tracker;

CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  amount DECIMAL(10, 2) NOT NULL,
  type ENUM('income', 'expense') NOT NULL,
  category ENUM('food', 'transport', 'shopping', 'bills', 'leisure', 'salary', 'other')
    NOT NULL DEFAULT 'other',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_transactions_created_at (created_at)
);
```

| Column | Meaning |
| --- | --- |
| `id` | Auto-increment key; defines oldest-first order |
| `name` | Trimmed transaction name |
| `amount` | Positive amount, 2 decimals |
| `type` | `income` adds, `expense` subtracts |
| `category` | Category slug stored in DB; UI maps to labels/colors |
| `created_at` | Auto timestamp; not shown/returned by API; `REPLACE` on edit resets it |

### Grants (unchanged, no UPDATE)

- `expense_tracker_app@localhost` has `SELECT, INSERT, DELETE, CREATE, DROP, ALTER` on `expense_tracker.*` + `USAGE` globally.
- **No `UPDATE` privilege.** PUT checks existence via `SELECT`, then `REPLACE INTO transactions (id, name, amount, type, category)` — atomically replaces the row with the same id using `INSERT` + `DELETE`.
- Root password untouched; root used only for initial account setup (not needed for the category migration because the app user has `ALTER`).

### Migration performed for categories

The previous table had no `category`; it had **0 rows**. Applied via the app user:

```sql
ALTER TABLE transactions
  ADD COLUMN category ENUM('food','transport','shopping','bills','leisure','salary','other')
  NOT NULL DEFAULT 'other' AFTER type;
```

`setup.sql` was updated for fresh installs. Existing local DB now has columns: `id`, `name`, `amount`, `type`, `category`, `created_at`; rows verified 0 after tests. Earlier Ledger `expenses` table had already been removed when the app was restyled.

---

## 7. Starting the application

```powershell
cd "P:\projects\Expense tracker"
npm run check     # optional
npm start
```

Boot sequence:

1. `server.js` loads `.env`.
2. `db.js` builds `mysql2` pool: env credentials, `waitForConnections: true`, `connectionLimit: 10`, `queueLimit: 0`, `connectTimeout: 4000`, `dateStrings: true`. Startup `getConnection` logs `Connected to MySQL` or error/demo notice; `db.on("error")` logs runtime errors.
3. `server.js` reads `index.html` into `INDEX_HTML`.
4. Express setup: `x-powered-by` disabled; JSON + urlencoded body limit `10kb`.
5. Routes registered: `/` + `/index.html` health handler → asset allowlist → `/transactions` CRUD → JSON error middleware.
6. Listener starts on `PORT` (default 3000):
   ```
   Expense Tracker running at http://localhost:3000
   Connected to MySQL
   ```
7. Foreground process serves requests until stopped.

`npm run dev` is the same with `node --watch`.

---

## 8. First page load in the browser

### 8.1 HTML request

`GET /` (or `/index.html`) → `checkDatabase` runs `SELECT 1` with a **750 ms** timer → injects `<meta name="expense-api" content="live" />` or `content="demo"` into the in-memory HTML → sends HTML (`text/html; charset=utf-8`, Express default ETag). Static hosts leave the built-in `demo` meta.

### 8.2 Head parsing

- Charset, viewport, description, `theme-color` (`#1a846c` light / updated by JS in dark), `expense-api`, title, inline SVG favicon.
- **Theme bootstrap inline script** runs before CSS: reads `localStorage["expenseTracker.theme"]`; if `dark`/`light` uses it, else `matchMedia("(prefers-color-scheme: dark)")`; fallback `light`; writes `document.documentElement.dataset.theme`.
- Preloads `fonts/raleway-latin.woff2` and `fonts/red-hat-text-latin.woff2`.
- `style.css` loads; `@font-face` + theme tokens apply.
- Body parses: skip link → header (title + theme button) → main container (top grid: balance + form left, insights right; transactions panel below) → footer → toast region → `script.js`.

### 8.3 `script.js` init

`init()`:

1. `applyTheme(existing dataset theme, false)` — sets `state.theme`, button label/title, meta `theme-color` (`#1a846c` light / `#123c32` dark).
2. `state.currency = loadCurrency()`; valid `$`, `₹`, `€`, `£`; default `$`; syncs select.
3. `clearAllErrors()`, `updateFormMode()` (Add new transaction / Add Transaction / Cancel hidden).
4. `bindEvents()`.
5. Reads `<meta name="expense-api">`:
   - `live` → `loadTransactions()` async.
   - else → mode `demo`, `loadDemoTransactions()`, loading false, `renderAll()`, resolve ready.

### 8.4 Live data load

`GET /transactions` with 2.8 s timeout → requires OK JSON array → `normalizeTransaction` (validates name/amount/type, normalizes category to known slug or `other`, rounds amount, stringifies id) → mode `api` → loading false → `renderAll()`. Any failure/timeout → mode `demo`, loads local data, renders.

### 8.5 Demo load

Reads `expenseTracker.transactions.v1`; if valid JSON array (including `[]`) normalizes and uses it; else seeds four sample transactions, persists, returns them.

### 8.6 Assets

Allowlisted: `/style.css`, `/script.js`, four font files (`raleway-latin.woff2`, `raleway-latin-ext.woff2`, `red-hat-text-latin.woff2`, `red-hat-text-latin-ext.woff2`). Non-allowlisted paths (db/server/package/`.env`/license docs/old fonts/old routes) → 404. Direct `file://` makes zero HTTP requests.

---

## 9. Rendering and calculations

### 9.1 Render pipeline

```text
renderAll()
  → pruneCategoryFilter()
  → updateModeUI()
  → renderBalance()
  → renderCharts()
  → updateFilterChips()
  → renderList()
  → updateExportState()
```

Called after load, add, update, delete, undo, reset, currency change. Theme toggle and filter/search/sort changes repaint via CSS or `renderList()` only.

### 9.2 Mode UI

| Mode | Footer status | Reset demo button |
| --- | --- | --- |
| `api` | `Live mode · MySQL` | hidden |
| `demo` | `Demo mode · saved in this browser` | visible |

### 9.3 Balance

`getBalanceCents()` sums each amount in integer cents (`+` income, `−` expense). `formatMoney` adds a leading `−` for negatives, optional `+`, currency symbol, `en-US` grouping, 2 decimals. `.top_card.negative` switches background green→red.

### 9.4 Charts (`renderCharts`)

**Income vs Expenses** (totals over the full dataset):

- Income text `+$0.00` format when >0 (else `$0.00`), expenses shown negative (`−$1,000.00`) when >0.
- Bar widths: `Math.max(4, Math.round(total / maxTotal * 1000) / 10)%` for nonzero totals; `0%` for zero; `maxTotal = max(income, expense, 1)`.
- Uses `--chart-income` / `--chart-expense` (green/red light, brighter mint/coral dark) on a track (`--track-bg`).

**Spending by Category** (expense transactions only, full dataset):

- Groups expense cents by category; drops zero categories; sorts descending by amount, ties by fixed category order (`food, transport, shopping, bills, leisure, salary, other`).
- Center total: whole amount when exact whole (`$1,000`), 2 decimals otherwise, compact (`$120K`) at ≥ 100,000.
- Donut: `conic-gradient(var(--cat-<slug>) start% end%, …)`, final stop forced to 100.00%. Colors are CSS variables so light/dark switches recolor automatically.
- Legend rows: dot, label, rounded percent (`percent0`), 2-decimal amount. Empty state: `is_empty` class, gray ring, center `$0`, legend “No expenses yet. Expense categories will appear here.”, aria-label “No expenses by category yet.”
- Donut has `role="img"`; aria-label lists total and every category percent/amount.
- Sample data: Expenses `$1,000` → Food 50% `$500.00`, Transport 50% `$500.00`; Income `+$2,000.00`.

### 9.5 Filter chips (`updateFilterChips`)

- If no transactions: hide chip row.
- Else counts all transactions per category; chips = `All` + categories with count > 0, in fixed category order, each with count.
- Active chip gets `.is_active`, `aria-pressed="true"`.
- `pruneCategoryFilter()` resets category to `all` whenever the active category has no rows (e.g., after delete/edit/reset).
- Clicking a chip updates active classes/aria in place (focus preserved) and calls `renderList()`.

### 9.6 Search + sort + list (`getFilteredSorted`, `renderList`)

- Search query = trimmed lowercase; matches `${name} ${CategoryLabel} ${type}`.
- Filter by `state.category` unless `all`.
- Wrap each item `{ tx, index }`; sort with stable tie-breakers:
  - `oldest` (`index` asc; default)
  - `newest` (`index` desc)
  - `amount-desc`, `amount-asc` (tie → original index)
  - `name-asc` (`localeCompare` en, case-insensitive; tie → original index)
- Count summary: `N transactions` when not filtering; `matched of total transactions` when search or category is active.
- Empty states:
  - total 0 → “No transactions yet. Add your first income or expense above.” (no button)
  - matches 0 but data exists → “No transactions match your filters.” + **Clear filters** button.
- Rows (`.transaction.income|expense`):
  - sr-only “Income/Expense: ”, escaped name, `.tx_category` tag (uppercase label),
  - `.right`: signed amount (`+` income / `−` expense, currency, 2 decimals), edit pencil button, delete trash button; `data-id`; aria-labels include type/name.
  - Row being edited gets `.is-editing` (green/dark focus outline + white inset line).
- `updateExportState()`: disables Export CSV for zero transactions and updates its title.

### 9.7 Sample data and numeric details

- Demo samples: Snacks `100` expense `food`; Food `400` expense `food`; Travelling `500` expense `transport`; Pocket money `2000` income `other`.
- Amounts displayed with `Intl.NumberFormat("en-US", {min/maxFractionDigits: 2})`; balances computed in cents to avoid float drift; chart center uses whole/compact variants.
- New demo ids: `crypto.randomUUID()` with a timestamp fallback.

---

## 10. Every click, keystroke, and interaction

### 10.1 Master click table

| Element / selector | Event | Behavior |
| --- | --- | --- |
| **Skip link** `.skip-link` | Click / first Tab+Enter | Focuses `<main id="main-content" tabindex="-1">`. |
| **Theme toggle** `#theme_toggle` | Click | `toggleTheme()` → `applyTheme(next, true)`: flips `html[data-theme]`, updates aria-label/title (“Switch to dark/light mode”), updates meta `theme-color`, saves `expenseTracker.theme`. CSS variables repaint surfaces, controls, chips, charts, toasts. No API call. |
| **Currency select** `#currency_select` | Change | Validates option, sets `state.currency`, saves `expenseTracker.currency`, re-renders balance, charts (compare totals + legend amounts), and list (row symbols + categories tags unchanged); updates form prefix. No API call or toast. |
| **Name field** `#transaction_name` | Input | Clears name error state. `maxlength=80`. |
| **Income / Expense radio** `#income` / `#expense` | Change | Clears type error; `syncCategoryForType(type)`: switching to income changes an expense-only category (Food/Transport/Shopping/Bills/Leisure) to `salary`; switching to expense changes `salary` to `food`; `other` stays `other`. |
| **Category select** `#transaction_category` | Change | Clears category error. Options: Food, Transport, Shopping, Bills, Leisure, Salary, Other (default Salary for initial Income; Food auto for Expense). |
| **Amount field** `#transaction_amount` | Input | Clears amount error. Number input `min=0.01`, `max=99999999.99`, `step=0.01`, decimal inputmode; `$`/current symbol prefix overlay. |
| **Add / Update Transaction** `#add_transaction` | Click or Enter in form | Submit → `handleSubmit` (10.2). |
| **Cancel Edit** `#cancel_edit` | Click | Visible only in edit mode; ignored while saving. Clears editing state + form, restores heading/button, hides button, unhighlights row, re-renders list, focuses name. No API call/toast. |
| **Edit button** `.edit_btn` in list | Click (delegated) | `enterEditMode(id)` (10.3). |
| **Delete button** `.delete_btn` in list | Click (delegated) | `handleDelete(id)` (10.4). |
| **Clear filters** `.btn_clear_filters` | Click (delegated) | `clearFilters()`: search empty, category `all`, search input + clear button reset, rebuild chips, render list, focus search. Sort is unchanged. |
| **Filter chip** `.filter_chip` | Click (delegated) | Ignores active chip; sets `state.category`, toggles `.is_active`/`aria-pressed` on chips, calls `renderList()`. Focus stays on chip. |
| **Search** `#search_input` | Typing / input | Updates `state.search`, shows clear button when value non-empty, calls `renderList()` on every keystroke. |
| **Search** `#search_input` | `Escape` | If search non-empty: prevent default, clear search/input, hide clear button, re-render list (category filter preserved). |
| **Search clear** `#search_clear` | Click | `clearSearch()` then focuses search input. |
| **Sort select** `#sort_select` | Change | Sets `state.sort`, calls `renderList()`. Focus stays on select. |
| **Export CSV** `#export_csv` | Click | Disabled when no transactions. Else `exportCSV()` (10.5). |
| **Reset demo data** `#reset_demo_btn` | Click (demo only) | `resetDemoData()` (10.6). Hidden live. |
| **Toast action** `.toast_action` | Click | Disables itself, dismisses toast, awaits Undo callback. |
| **Toast close** `.toast_close` | Click | Dismisses toast, clears timer. |
| **Charts / headings / labels / footer text / rows** | Click | Rows not clickable; only row action buttons act. Bars/donut are visual (donut has aria-label). |

### 10.2 Add / Update submit (`handleSubmit`)

1. `preventDefault`; ignore if already submitting.
2. Clear all errors; read `{ name: trimmed, type: checked radio, category: select value, amount: raw string }`.
3. Validate: name required ≤80; type income/expense; category valid slug; amount required, finite, `>0`, ≤ `99,999,999.99`.
4. Errors → write `.field_error`, unhide, `aria-invalid`, `.has-error` on group (inputs/select styled with error border + tinted bg); focus first invalid in order name → type → category → amount. No request.
5. Valid → payload `{ name, type, category, amount: rounded cents }`; keep `editingId`, `wasEditing`; `setSubmitting(true)` disables Add + Cancel, label “Saving…” or “Updating…”.
6. If startup still loading, await ready.
7. **Demo mode:**
   - Edit: find index by id, merge payload; Add: push `{ id: makeId(), ...payload }`; persist `expenseTracker.transactions.v1`. Storage failure sets flag but memory state updates.
8. **Live mode:**
   - Add → `POST /transactions`; Edit → `PUT /transactions/:id`; JSON, 8 s timeout.
   - Non-OK → throw server `error` message.
   - Response `transaction` normalized; add appends / edit replaces matching index. If missing transaction object → `refreshFromApi()` (`GET /transactions`, 6 s).
9. Success: clear edit state, reset form (name/amount blank, Income checked, Salary selected), clear errors, restore heading/button/Cancel hidden/unhighlight, `renderAll()` (balance, charts, chips, list, export), toast “Transaction added.” / “Transaction updated.” (or session-only message if storage failed), focus name.
10. Error: error toast (server message or timeout text), form values/type/category/edit mode preserved, state untouched.
11. `finally`: `setSubmitting(false)` + `updateFormMode()` restore buttons/label.

### 10.3 Edit mode (`enterEditMode`)

1. Ignore while saving; find transaction by string id.
2. Set `state.editingId`; fill name, amount `toFixed(2)`, matching type radio, category select; clear errors.
3. Heading → “Edit transaction”; button → “Update Transaction”; show red Cancel Edit; re-render list to highlight `.is-editing`.
4. If form panel is not fully in viewport → `scrollIntoView({behavior: smooth, block:center})` (instant with reduced motion).
5. After 0 ms (visible / reduced motion) or 320 ms (after smooth scroll), focus + select name text.

Cancel/edit state resets after successful save, Cancel Edit click, deleting the edited row, reset demo data, or switching Edit to another row.

### 10.4 Delete + Undo (`handleDelete`, `restoreTransaction`)

1. Ignore while saving; find index; if missing abort.
2. Splice out, re-render (optimistic).
3. If removed row was being edited → clear edit state + form + heading/button/Cancel.
4. If filter category now empty, `pruneCategoryFilter` resets to All; chips rebuild accordingly.
5. Focus moves to the delete button at the same index (or last remaining), else name field.
6. **Demo:** persist, show info toast `Deleted “<name>”.` with Undo → `restoreTransaction(removed, index)` splices back at original index, persists, renders, “Transaction restored.”; toast changes “Previous demo data restored” only for reset flow.
7. **Live:** `DELETE /transactions/:id` (8 s). Success → same Undo toast. Failure/timeout → reinsert removed at original index, render, error toast. Undo → `POST /transactions` with `{name, amount, type, category}`; returned row (new id) appended at end; fallback refresh if no row; toast “Transaction restored.”/error.

### 10.5 CSV export (`exportCSV`)

1. Guard if empty (button disabled anyway).
2. `sortAllForExport()`: all transactions wrapped `{tx,index}` sorted by active `state.sort` (same sorters as list). Search/category filters do **not** restrict export.
3. Rows: `[name, amount.toFixed(2), type, categoryLabel]`; header `Name,Amount,Type,Category`.
4. `csvCell`: prefixes `'` when a field starts with `= + - @ tab CR` (formula-injection guard); wraps in quotes and doubles quotes when contains `,`, `"`, CR, LF.
5. Joins rows with CRLF, prepends BOM `\uFEFF`, Blob type `text/csv;charset=utf-8`, object URL, hidden anchor with `download="expense-tracker-YYYY-MM-DD.csv"` (local date), click, remove; revokes URL after 30 s.
6. Success toast `Exported N transactions to CSV.`

### 10.6 Reset demo data

Visible only in demo mode; ignored while saving.

1. Snapshot current transactions.
2. Clear edit state + form; clear search/category/sort controls (sort → oldest, search empty, category all).
3. Replace state with fresh sample copies; persist; `renderAll()` (balance, charts, chips, list, export).
4. Toast `Demo data reset to the sample transactions.` + Undo.
5. Undo restores snapshot transactions, persists, re-renders, toast `Previous demo data restored.` (filter controls stay cleared; currency/theme untouched).

### 10.7 Toasts

- Region `#toast_region` `aria-live="polite"` + `aria-atomic="true"`, bottom center; tokens recolor per theme.
- `showToast(message, type, options)` builds DOM safely (`textContent` message), icon (success/info/error), optional Undo action, close button; replaces any existing toast/timer.
- Auto-dismiss: 6500 ms with action, 5200 ms error, 3800 ms otherwise. Action click disables button, removes toast, runs callback. Close click immediately removes.

### 10.8 Keyboard and focus order

Tab order in light/dark:

1. Skip link
2. Theme toggle
3. Currency select
4. Name
5. Income radio → Expense radio (arrow keys move/select natively)
6. Category select
7. Amount
8. Add/Update Transaction
9. Cancel Edit (edit mode only)
10. Search → clear button when visible
11. Sort select
12. Export CSV (focusable even when disabled? disabled buttons are skipped)
13. Filter chips (if shown)
14. Per-row Edit then Delete buttons
15. Reset demo data (demo mode)
16. Toast action/close while visible

Focus rules: invalid submit → first invalid control; add/update/cancel/reset/delete-all → name; Clear filters/clear search → search; edit → name selected; delete → next delete button (or name); filter chips and sort keep native focus. Rows are not tabbable. No modal/trap.

### 10.9 Hover / active / focus visuals

- Theme button darkens on hover; icons swap moon (light) / sun (dark).
- Currency select darkens on hover, white focus ring.
- Inputs/selects: hover darker border; focus border `--focus` + 2px ring; error border `--error-text` + tinted background/ring.
- Buttons darken (green/red), active shift 1px; disabled opacity .5, no pointer action.
- Transaction rows: hover inset white border; `.is-editing` dark focus outline + white inset.
- Icon buttons hover dark chip + `#d1f3ff` icon; white focus ring.
- Filter chips hover darker border; active green/white; focus ring `--focus`.
- Search clear icon hover turns ink; sort/export same button styling.
- Links/buttons on green/red surfaces use white focus outlines; on panels use `--focus`.
- Motion: row-in 0.22 s, toast-in 0.24 s, chart bars 0.4 s width, donut 0.35 s bg, theme color transitions 0.25–0.3 s; `prefers-reduced-motion` collapses all.

---

## 11. Backend API reference and data flow

Responses JSON; `x-powered-by` disabled; JSON/urlencoded body cap 10 kb.

### GET `/` and `/index.html`

`checkDatabase` (`SELECT 1` ≤750 ms) → inject `content="live|demo"` in `<meta name="expense-api">` → send HTML.

### GET `/transactions`

```sql
SELECT id, name, amount, type, category FROM transactions ORDER BY id ASC
```

`200` array (`amount` decimal string normalized client-side) · `503 { error: "Database unavailable. Please try again." }`.

### POST `/transactions`

Body `{ name, amount, type, category }`.

Validation errors (`400`):
- “Name must be between 1 and 80 characters.”
- “Amount must be a positive number.”
- “Type must be income or expense.”
- “Category must be one of: food, transport, shopping, bills, leisure, salary, other.”

`INSERT INTO transactions (name, amount, type, category) VALUES (?, ?, ?, ?)` with rounded amount → `201 { success:true, transaction:{id,name,amount,type,category} }` · DB error `503`.

### PUT `/transactions/:id`

- id must be positive integer else `400 { error:"Invalid transaction id." }`; body same validation.
- `SELECT id FROM transactions WHERE id = ?` → none: `404 { error:"Transaction not found." }`.
- `REPLACE INTO transactions (id, name, amount, type, category) VALUES (?, ?, ?, ?, ?)` (no UPDATE grant required; resets `created_at`, keeps id/order).
- `200 { success:true, transaction:{id,name,amount,type,category} }` · errors `503`.

### DELETE `/transactions/:id`

Positive integer else `400` “Invalid transaction id.”; `DELETE FROM transactions WHERE id = ?`; `affectedRows 0` → `404` “Transaction not found.”; success `200 { success:true }`.

### Static allowlist

`/style.css`, `/script.js`, `/fonts/raleway-latin.woff2`, `/fonts/raleway-latin-ext.woff2`, `/fonts/red-hat-text-latin.woff2`, `/fonts/red-hat-text-latin-ext.woff2`. Everything else (including docs, `.env`, DB/server files, license texts, old fonts/routes) → 404.

### Error middleware

Malformed JSON → `400 { error:"Invalid JSON body." }`; body too large → `413 { error:"Request body is too large." }`; headers already sent → next(err); other → 500 `{ error:"Something went wrong." }`.

### Listener

`EADDRINUSE` → clear message + exit 1; other errors rethrown.

---

## 12. Styling, themes, responsiveness, accessibility

### Light tokens (`:root`)

| Token | Value |
| --- | --- |
| `--green` / `--green-hover` | `#1a846c` / `#094d3d` |
| `--red` / `--red-hover` | `#d63350` / `#9e1028` |
| `--page` / `--surface` / `--panel` | `#ffffff` / `#ffffff` / `#d4d4d4` |
| `--ink` / `--muted` / `--placeholder` | `#222222` / `#4f4f4f` / `#6d6d6d` |
| `--input-bg` / `--input-border` / hover | `#ffffff` / `#6d6d6d` / `#454545` |
| `--empty-bg` / `--empty-text` | `#efefef` / `#4f4f4f` |
| `--line` / `--chart-divider` | `#bdbdbd` / `#b3b3b3` |
| `--focus` / `--focus-ring` | `#094d3d` / rgba(9,77,61,.28) |
| `--error-text` / `--error-ring` | `#8f0f24` / rgba(143,15,36,.2) |
| `--header-bg` / `--footer-bg` | `#1a846c` / `#1a846c` |
| `--chip-bg` / `--chip-ink` / `--chip-border` | `#ffffff` / `#222222` / `#7a7a7a` |
| `--chip-active-bg` / `--chip-active-ink` | `#1a846c` / `#ffffff` |
| `--track-bg` / `--chart-income` / `--chart-expense` | `#c2c2c2` / `#1a846c` / `#d63350` |
| `--cat-food/transport/shopping/bills/leisure/salary/other` | `#b83a2e`, `#2e6f95`, `#7653a3`, `#8f6414`, `#267a62`, `#4c7a2c`, `#66716d` |

### Dark tokens (`[data-theme="dark"]`)

| Token | Value |
| --- | --- |
| `--page` / `--surface` / `--panel` | `#0e1714` / `#16221e` / `#1c2a25` |
| `--ink` / `--muted` / `--placeholder` | `#f1f5f3` / `#b1c1ba` / `#95a69f` |
| `--input-bg` / `--input-border` / hover | `#0f1916` / `#6f8880` / `#9bb4ab` |
| `--input-error-bg` / `--empty-bg` / `--empty-text` | `#2b151a` / `#121d19` / `#b3c3bc` |
| `--line` / `--chart-divider` | `#34463f` / `#3a4e47` |
| `--focus` / `--focus-ring` | `#8ce4cc` / rgba(140,228,204,.3) |
| `--error-text` / `--error-ring` | `#ffadba` / rgba(255,173,186,.22) |
| `--header-bg` / `--footer-bg` | `#123c32` / `#123c32` |
| `--chip-bg` / `--chip-ink` / `--chip-border` | `#20302b` / `#eef4f1` / `#667e76` |
| `--track-bg` / `--chart-income` / `--chart-expense` | `#12201b` / `#45d1b2` / `#ff7f92` |
| `--cat-food/transport/shopping/bills/leisure/salary/other` | `#ff857b`, `#70b9e2`, `#bfa4f2`, `#e7b65f`, `#63d6b6`, `#a1d57f`, `#aab8b3` |

Shared dark/light accent surfaces: `--green` `#1a846c`, `--red` `#d63350` (white text ≥4.6:1); hovers in dark: `#0c5a49` / `#a5213b`. Toast tokens: success `#094d3d` light / `#0c5a49` dark, info `#1f1f1f` / `#22352f`, error `#8f0f24`, white text + colored left border. `color-scheme` switches light/dark so native select/radio controls follow the theme. Theme is applied before first paint by the head script.

### Typography

- Raleway (variable 400–700) for all main UI; Red Hat Text (variable 400–700) for header/footer.
- Fonts self-hosted (`font-display: swap`), Latin preloaded, Latin-ext on demand (e.g., `₹`); system fallbacks `"Segoe UI", Tahoma, sans-serif`.

### Layout and breakpoints

| Region | Desktop (>900px) | ≤900px | ≤640px | ≤560px / ≤460px / ≤400px / ≤380px / ≤340px |
| --- | --- | --- | --- | --- |
| Container | max-width 960px, 16px side padding, 24px top margin | max-width 620px; single-column top grid | — | 14px padding ≤560; 12px padding + 13px panel pad ≤340 |
| Top grid | 2 equal columns; top cards stretch to equal height | stacked: balance → form → insights | — | — |
| Header | 20px vertical, 64px side padding; toggle right | — | — | 17px/56px ≤560; title 1.55rem ≤380 |
| Form groups | 86px label + control columns | — | — | single column ≤460 |
| Toolbar | search 1fr + sort + export in one row | — | search spans full row, sort+export share row | stacked single column ≤380 |
| Filter chips | wrap | — | horizontal scroll row with hidden scrollbar | — |
| Transaction list | 2-column grid (10px gap) | 1-column grid | — | tighter padding/fonts ≤460/≤340 |
| Charts | 118px donut + legend | — | — | 96px donut ≤400; smaller legend font |

### Accessibility

- Landmarks/headings: header h1, balance h2, section h3s, chart block h4s.
- Skip link; main `tabindex="-1"`; focus management as in 10.8.
- Labels for name/category/amount/currency/search/sort; radio group `role="radiogroup"` + `aria-labelledby` + `aria-describedby`; error `<p>`s hidden/unhidden; `aria-invalid` + `.has-error`.
- Balance `aria-live="polite"`; toast region `aria-live="polite" aria-atomic="true"`; donut `role="img"` + detailed dynamic aria-label.
- Filter chips `aria-pressed`; theme button aria-label/title; export button title; icon buttons named; SVG icons `aria-hidden`.
- Transaction rows include sr-only type and amount labels plus category text; meaning never color-only.
- Contrast: all text tokens checked; category chart colors ≥3:1 vs panels (light 3.4–4.0, dark 6.3–8.8); donut center manually verified (light label 5.53:1, dark 7.96:1; ink 10.7:1 / 13.6:1). axe-core reports 0 violations in 10 states; only pseudo-element donut center is reported "incomplete", checked manually.
- Reduced motion: disables smooth scroll and collapses animations/transitions to 0.01 ms.
- Native controls: radios with arrow-key behavior, search, selects, number input; no custom traps.

---

## 13. Live mode vs Demo mode vs static file

```text
GET / to Express
   │
   ▼
SELECT 1 (≤750 ms)
   ├── ok ──► meta live ──► client GET /transactions
   │                          ├─ ok → Live mode · MySQL
   │                          └─ fail/timeout → demo fallback
   └── fail ─► meta demo ─► load localStorage (seed samples if missing)
```

- Static host or `file://`: built-in meta `demo`; zero API calls.
- Demo keys: `expenseTracker.transactions.v1` (array), `expenseTracker.currency`, `expenseTracker.theme`.
- Missing transactions key → seed 4 samples; existing `[]` → intentional empty state; corrupt data → reseed.
- Storage write failures warn and continue in memory (toast notes session-only on add/update).
- Live mode never writes transactions to localStorage; currency/theme remain local preferences.
- Edit/add/delete failures in live mode never silently switch to demo writes.
- Reset demo data/Undo local only; live DB unaffected (button hidden live).
- CSV works in both modes (exports current state array).
- Before category feature, saved demo arrays missing `category` normalize to `other`.

---

## 14. End-to-end walkthrough

1. **Terminal:** `cd "P:\projects\Expense tracker"` → `npm start` → logs server URL + `Connected to MySQL`.
2. **Open `http://localhost:3000`.** `GET /` runs health check → HTML meta `live`; head script sets light/dark from saved/OS; CSS/fonts load; `init()` binds events; `GET /transactions` loads rows (empty first time); footer **Live mode · MySQL**; balance `$0.00`; empty state; charts zero; filters hidden; export disabled; reset hidden.
3. **Add income:** Name `Salary`, Type Income, Category Salary, Amount `1000` → click Add → `POST /transactions` → row green `Salary [SALARY] +$1,000.00`; balance `$1,000.00`; compare `+$1,000.00` full bar / `$0.00`; chips `All 1`, `Salary 1`; export enabled; toast “Transaction added.”
4. **Add expense:** Name `Rent`, click Expense (category auto switches Salary→Food), choose Bills, Amount `1500` → Add → row red `Rent [BILLS] −$1,500.00`; balance `−$500.00`; card turns red; compare income `+$1,000.00` (66.7% bar) vs expenses `−$1,500.00` (100% bar); donut `$1,500` Bills 100%; chips `All 2`, `Bills 1`, `Salary 1`.
5. **Filters/search/sort:** click Bills chip → only Rent, count `1 of 2 transactions`; type `rent` → still Rent; sort `Newest first`; Clear search/Escape; All chip restores both. Charts stay global throughout.
6. **Edit:** click pencil on Rent → form heading “Edit transaction”, fields Rent/Bills/Expense/1500.00, row outlined, button “Update Transaction”, red Cancel Edit shown. Change name `Rent (updated)`, Amount `200`, Category Food, click Update → `PUT /transactions/2` → row Food −$200; balance `$800.00` green; donut Food 100% `$200`; compare income `+$1,000.00` 100% vs expenses `−$200.00` 20%; chips `All 2`, `Food 1`, `Salary 1`; toast “Transaction updated.”; edit mode exits.
7. **Cancel Edit:** click pencil, alter field, click Cancel Edit → unchanged data, form clean, highlight removed, focus name.
8. **Export CSV:** choose sort `Highest amount` → click Export CSV → download `expense-tracker-YYYY-MM-DD.csv` with BOM, header `Name,Amount,Type,Category`, rows sorted by amount (ignoring search/category).
9. **Dark mode:** click moon → surfaces switch to dark tokens, chart bars/legend resolve bright palette, meta `theme-color` `#123c32`, label “Switch to light mode”, saved `expenseTracker.theme=dark`; reload keeps dark; click sun returns light.
10. **Delete + Undo:** trash on Salary → row removed, balance `−$200.00` red, count changes, `DELETE /transactions/1`; toast Deleted with Undo; Undo → `POST /transactions` recreates Salary (appended at end), balance `$800.00`, toast “Transaction restored.”; category preserved.
11. **Cleanup:** delete remaining rows → empty state, charts zero, chips hidden, export disabled; DB 0 rows.
12. **Demo check:** open `index.html` or stop MySQL → four samples, `$1,000.00`, same charts/chips; add/edit/delete/undo/reset persist in localStorage; footer shows demo mode + Reset demo data; zero HTTP requests.
13. **Stop:** `Ctrl+C` (answer `Y` if npm asks). MySQL80 keeps running.

---

## 15. Stopping the application

```text
Ctrl+C
```

Answer `Y` to `Terminate batch job (Y/N)?` if prompted. Node exits; port 3000 closes; MySQL pool ends. No background jobs remain.

Check port free:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
```

Leftover listener cleanup:

```powershell
$conn = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) { Stop-Process -Id $conn.OwningProcess -Force }
```

MySQL service (admin, only if needed): `Stop-Service MySQL80` / `Start-Service MySQL80`.

---

## 16. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Footer says **Demo mode** unexpectedly | MySQL down / health check failed, or opened via `file://`/static host. Check MySQL80 + `.env`, restart `npm start`, reload. |
| `ER_ACCESS_DENIED_ERROR` | Wrong DB user/password in `.env`; restore from private secrets file, restart. |
| `ECONNREFUSED` | MySQL not listening; start service / verify host/port. |
| API `503` / form error toast | DB query failed; check terminal logs. Live input stays intact; retry when DB returns. |
| Edit fails but server log shows access denied | App user missing SELECT/INSERT/DELETE/ALTER or schema changed; use REPLACE-compatible grants. |
| Unknown column `category` | Older table missing migration; run the `ALTER TABLE … ADD COLUMN category …` statement in section 6. |
| Charts or legend empty | No expense rows yet (income-only produces compare bar but no donut); charts ignore list filters by design. |
| Donut/compare stale after filter change | By design: insights summarize the full dataset. |
| CSV order differs from list | Export sorts **all** rows using the active sort, ignoring search/category filters. Expected. |
| Category chip disappears | Chips only list categories with count > 0; when the last row of the active category is removed/edited, filter resets to All. |
| Changing radio changed my Category | Intentional default sync: income ↔ salary, expense ↔ food; choose any category afterward. |
| Theme flashes/wrong | Saved `expenseTracker.theme`, else OS `prefers-color-scheme`; head script applies before paint. Clear site data to follow OS again. |
| Demo data altered | Stored in localStorage; **Reset demo data** (Undo available) or clear site storage. |
| `[]` shows `$0.00` instead of samples | Empty array is respected as intentional; use Reset demo data. |
| `EADDRINUSE` | Port 3000 busy; stop other server or set `PORT=3001` in `.env`. |
| Fonts fall back | `fonts/` not deployed completely; check font URL returns 200. |
| CSV opens oddly in Excel | File already includes UTF-8 BOM; use Excel import if needed. |
| `mysql.exe` not found / PowerShell `<` error | Use full MySQL path; PowerShell needs `cmd /c '"…mysql.exe" -u root -p < setup.sql'`. |

---

## 17. Verification and test history

All checks ran from `P:\projects\Expense tracker`; temporary test harnesses live in the system temp folder, not the repo.

| Check | Result |
| --- | --- |
| `npm run check` | Passes (`server.js`, `db.js`, `script.js` syntax) |
| Demo / offline / responsive suite (`test-v2-demo.mjs`, file://) | **48/48 passed** — initial samples + categories, charts, chips, fonts, zero HTTP, desktop overflow, dark theme toggle/persistence + computed palette, currency update/persistence, category filter, clear/escape search, combined filter+search, no-match state + Clear filters, all 5 sorts + combination, validation errors, type→category auto-sync, add expense/category/charts/chips/storage, edit + category change, Cancel Edit, delete/Undo + focus + chip removal + filter reset, CSV download (BOM, header, sorted order, category column), reset + Undo, XSS escape, negative red card + Bills charts, empty storage edge, first income/expense from empty, 390px + 320px layouts |
| Real API + MySQL suite (`test-v2-api.mjs`) | **21/21 passed** — live meta + head assets, hidden x-powered-by, all 4 fonts, blocked paths/old routes, empty list, POST income/expense with category, GET order + category, PUT updates incl. unchanged values/type/category, GET persistence, 404/400, 11 invalid payload messages incl. category, rounding, delete + cleanup, malformed JSON |
| Real browser + live MySQL flow (`test-v2-live.mjs`) | **12/12 passed** — live empty state + zero charts, add income, expense category sync + red negative balance + donut, filter+search, edit name/amount/category via PUT, reload persistence, dark toggle without DB writes, delete + red state, Undo re-POST with category/type, cleanup to empty |
| Mocked API failure/rollback suite (`test-v2-api-mock.mjs`) | **9/9 passed** — GET-only load, failed add preserves form+category, live add payload, failed edit keeps edit mode, successful category edit, failed delete rollback, live delete + Undo preserving category, client-only currency/theme, zero demo storage writes |
| axe-core 4.10.2 (`test-v2-axe.mjs`) | **0 violations** across 10 states: desktop demo light/dark, edit dark, validation errors light/dark, no-match filters dark, mobile light/dark, live empty light/dark. Donut center contrast (axe incomplete due pseudo-element) verified manually 5.53:1 / 7.96:1. |
| Lighthouse 12.8.2 mobile | **97 Performance · 100 Accessibility · 100 Best Practices · 100 SEO**; FCP 1.6 s, LCP 2.2 s, TBT 150 ms, CLS 0; console errors 0 (`lighthouse-tracker-v2.json` in temp). Scores vary by run/load. |
| Database after tests | `expenses` legacy table gone; `transactions` columns id/name/amount/type/category/created_at; 0 rows. |
| Screenshots | `screenshots/expense-tracker-desktop.png` (1280×1000 light), `expense-tracker-dark.png` (1280×1000 dark), `expense-tracker-mobile.png` (780×3004, 390 CSS px @2x). |

---

## 18. Security and Git push checklist

### Protections

1. `.env` — app credentials only (`expense_tracker_app`), gitignored.
2. Private `P:\projects\Expense tracker secrets\PASSWORDS.txt` — outside repo, ACL = current user + SYSTEM; app password + root placeholder note.
3. Dedicated app DB user — scoped to `expense_tracker.*`; no root runtime; no UPDATE grant (REPLACE design).
4. `.setup-app-user.sql` — deleted after setup; filename still ignored.
5. Root password — never shared with assistant, never stored in project docs/env; unchanged.
6. No external runtime requests — self-hosted fonts, inline SVGs; only same-origin `/transactions` in live mode.
7. `.gitignore` — node_modules, .env/.env.* (except example), setup SQL, logs, `.secrets*`, `secrets*`, `SECRETS*`, `PASSWORDS*`, `Passwords*`, `passwords*`, `*.pem`, `*.key`, OS cruft.
8. Output safety — HTML escaping for names/categories/labels; textContent toasts; parameterized SQL; validation both ends; 10 kb body cap; file allowlist.
9. XSS payload tested (`<img onerror>`) in names — rendered as text, zero injected images/scripts.
10. CSV formula-injection guard + quote escaping.

### Honest limits

- Any process/AI running as your Windows user with disk access can read local files including the secrets folder. Outside-folder placement protects against git/repo-scoped mistakes, not full-disk access under your account.
- `.env` is inside the project and relies on `.gitignore`; never remove/negate it or force-add.
- If a secret is ever pushed, rotate it; history keeps old commits.

### Publishing to GitHub

Remote: `origin` → `https://github.com/Pardhu2329/Ledger.git` (public), branch `main`.

```powershell
cd "P:\projects\Expense tracker"
git status --short
git status --short --ignored
git ls-files
git push -u origin main
```

Verify before each push:

- `git ls-files` contains **no** `.env`, `PASSWORDS*`, `secrets*`, `.setup-app-user.sql`, `node_modules/`, logs, `.pem`, `.key`.
- `git status --ignored` shows `!! .env` and `!! node_modules/`.
- Only app code, docs, fonts, screenshots, package files, `.env.example`, `.gitignore`, and `.vscode/settings.json` are tracked.
- `PASSWORDS.txt` is in the sibling `Expense tracker secrets` folder; `git add .` in the project cannot include it.

---

## 19. Quick reference

### Commands

```powershell
cd "P:\projects\Expense tracker"
npm start          # http://localhost:3000 — Ctrl+C to stop (Y if prompted)
npm run dev        # node --watch server.js
npm run check      # syntax checks
```

### Endpoints

| Method | Path | Use |
| --- | --- | --- |
| GET | `/` or `/index.html` | App HTML with live/demo meta |
| GET | `/transactions` | All rows by id asc |
| POST | `/transactions` | Add `{ name, amount, type, category }` |
| PUT | `/transactions/:id` | Update same fields (existence check + REPLACE) |
| DELETE | `/transactions/:id` | Delete |
| GET | `/style.css`, `/script.js`, `/fonts/*.woff2` | Allowlisted assets only |

### Storage keys

- `expenseTracker.transactions.v1` — demo transactions
- `expenseTracker.currency` — `$` / `₹` / `€` / `£`
- `expenseTracker.theme` — `light` / `dark`

### Paths

```text
P:\projects\Expense tracker\                 App root
P:\projects\Expense tracker\index.html       Page shell + theme bootstrap + charts markup
P:\projects\Expense tracker\style.css        Light/dark tokens + components + responsive
P:\projects\Expense tracker\script.js        State, charts, filters, search/sort, CSV, CRUD
P:\projects\Expense tracker\server.js        Express API + health gate + allowlist
P:\projects\Expense tracker\db.js            MySQL pool
P:\projects\Expense tracker\setup.sql        transactions schema (with category)
P:\projects\Expense tracker\fonts\           Raleway + Red Hat Text + OFL licenses
P:\projects\Expense tracker\screenshots\     desktop light, desktop dark, mobile
P:\projects\Expense tracker\README.md        Portfolio overview
P:\projects\Expense tracker\WORKFLOW.md      This guide
P:\projects\Expense tracker\.env             Local secret credentials (gitignored)
P:\projects\Expense tracker secrets\PASSWORDS.txt  Private secrets (outside repo)
```

*End of guide.*

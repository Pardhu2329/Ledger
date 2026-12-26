# Expense Tracker

A clean, responsive income & expense tracker in the visual direction of my original HTML/CSS/JavaScript project — now with **dark mode, charts, category filters, search/sort, and CSV export**, all built in the same flat green/red style. Live MySQL persistence is used when the Express server can reach MySQL; an instant localStorage demo handles static hosting and offline use.

![Expense Tracker dashboard in light mode](screenshots/expense-tracker-desktop.png)

> **Full walkthrough:** [WORKFLOW.md](WORKFLOW.md) covers the start-to-stop lifecycle, every click/keystroke, tools used, API flow, calculations, database details, and the Git/secrets checklist.

## Built on my original style

- Green header and balance card, red expense rows, gray form/insight panels, white page, flat square edges.
- **Raleway** for the interface and **Red Hat Text** for header, footer, and labels.
- Income / Expense radios, running balance (red when negative), custom currency, edit / cancel-edit / delete, Undo, and localStorage demo.
- This build distills the design of my original Expense Tracker project. The earlier reference files were removed from the repository once the restyle and feature set were complete.
- Added features keep the same visual language; the dark theme swaps to deep green-charcoal surfaces with brighter chart accents while preserving the green/red identity.

The palette keeps the original `#1C8D73` / `#E6425E` feel while meeting WCAG AA for white text in light mode (`#1A846C`, `#D63350`), with a separate AA-checked dark palette.

| Dark mode | Mobile |
| --- | --- |
| <img src="screenshots/expense-tracker-dark.png" alt="Expense Tracker dark mode with charts, filters and search" width="100%" /> | <img src="screenshots/expense-tracker-mobile.png" alt="Expense Tracker on a 390px mobile screen" width="100%" /> |

## Features

| Area | What it does |
| --- | --- |
| **Balance card** | Calculates `income − expenses` in cents, formats money with the selected currency, and turns red when the balance is negative. |
| **Dark mode** | Moon/sun toggle in the header. Saves `expenseTracker.theme` and defaults to the OS `prefers-color-scheme`; applied before first paint. |
| **Add transaction** | Name, Income/Expense, Category, and Amount with inline validation. Income defaults to Salary; Expense defaults to Food, switching automatically when the type changes. |
| **Categories** | `Food`, `Transport`, `Shopping`, `Bills`, `Leisure`, `Salary`, `Other` — shown as tags on every row and stored in MySQL/localStorage. |
| **Charts** | **Income vs Expenses** comparison bars and a **Spending by Category** CSS `conic-gradient` donut with legend, percentages, and accessible labels. Charts reflect the full dataset, independent of list filters. |
| **Category filters** | Chips for `All` plus only categories that currently have transactions, with counts and `aria-pressed` state. Deleting the last row in a filtered category resets the filter to All. |
| **Search** | Instant, case-insensitive match across name, category label, and type (`income`/`expense`). Clear button + Escape support. |
| **Sort** | Oldest first (default, matches original order), Newest first, Highest amount, Lowest amount, Name A–Z; ties keep insertion order. |
| **CSV export** | Downloads **all** transactions using the active sort, columns `Name, Amount, Type, Category`, UTF-8 BOM, CRLF, quote escaping, and spreadsheet-formula protection. |
| **Edit + Cancel Edit** | Pencil loads name, type, category, and amount into the form; row highlights; Cancel Edit restores everything without saving. |
| **Delete + Undo** | Optimistic delete with focus moved to the next delete button. Demo Undo restores the same index; live Undo re-creates the row via POST. Failed live deletes roll back; failed edits stay in edit mode. |
| **Currency** | `$ USD`, `₹ INR`, `€ EUR`, `£ GBP`; updates balance, rows, charts, legend, and the amount prefix, saved locally. |
| **Live MySQL / Demo** | Express serves `/transactions` CRUD using a pooled `mysql2` connection; static/offline/DB-outage pages fall back to four sample transactions from the original report (`Snacks −100`, `Food −400`, `Travelling −500`, `Pocket money +2000` → `1,000.00`). |
| **Feedback + a11y** | Inline errors, live-region balance and toasts, labelled controls, skip link, visible focus rings, keyboard-operable filters/theme/export, and reduced-motion support. |

## Tech stack

- **Front end:** HTML5, modern CSS (tokens, Grid, Flexbox, `conic-gradient`, theme tokens, responsive breakpoints, `prefers-reduced-motion`), vanilla JavaScript (ES2020+).
- **Back end:** Node.js `>=18`, Express `5.1`, `mysql2` pool, `dotenv`.
- **Database:** MySQL 8 — `expense_tracker.transactions`.
- **Fonts:** Raleway + Red Hat Text, self-hosted variable `woff2` subsets (Latin preloaded, Latin-ext on demand) under SIL OFL.
- **Icons:** Inline SVGs for theme, search, download, edit, delete, and toasts — no icon CDN.

## Run locally

### Option A — instant demo (no database)

```bash
npm install
npm start
```

Open **http://localhost:3000**. If MySQL is unreachable, the page is marked `demo` and loads four sample transactions from `localStorage`; footer shows **Demo mode · saved in this browser**. Opening `index.html` directly works too — with zero HTTP requests.

### Option B — live MySQL

1. Run `setup.sql` with an admin MySQL login:

   ```bash
   mysql -u root -p < setup.sql
   ```

   Windows Command Prompt from the project folder:

   ```bat
   "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < setup.sql
   ```

2. Dedicated application user (already configured on this machine):

   ```sql
   CREATE USER IF NOT EXISTS 'expense_tracker_app'@'localhost'
     IDENTIFIED BY '<choose-a-strong-password>';
   GRANT SELECT, INSERT, DELETE, CREATE, DROP, ALTER
     ON expense_tracker.* TO 'expense_tracker_app'@'localhost';
   FLUSH PRIVILEGES;
   ```

   `UPDATE` is not required: edit checks the row exists, then writes it back with `REPLACE INTO`, which uses `INSERT` + `DELETE` and preserves the id/order.

3. Copy `.env.example` to `.env` and set credentials. Current credentials live only in the gitignored `.env` and the private secrets file outside this folder.

4. Start:

   ```bash
   npm start
   ```

   Express answers `GET /` only after `SELECT 1` (750 ms watchdog) and writes `<meta name="expense-api" content="live|demo">`.

**Upgrading an older local table without `category`:**

```sql
ALTER TABLE transactions
  ADD COLUMN category ENUM('food','transport','shopping','bills','leisure','salary','other')
  NOT NULL DEFAULT 'other' AFTER type;
```

### Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start Express on port `3000` (or `PORT` in `.env`). |
| `npm run dev` | Start with Node's built-in `--watch`. |
| `npm run check` | Syntax-check `server.js`, `db.js`, and `script.js`. |

## API reference

| Method | Endpoint | Body / Params | Responses |
| --- | --- | --- | --- |
| `GET` | `/transactions` | — | `200` array of `{ id, name, amount, type, category }`, ordered by `id ASC`; `503` if MySQL is unavailable. |
| `POST` | `/transactions` | JSON `{ name, amount, type, category }` | `201 { success: true, transaction }` · `400` validation · `503` database unavailable. |
| `PUT` | `/transactions/:id` | Positive integer `id`; same body as `POST` | `200 { success: true, transaction }` · `400` invalid id/body · `404` not found · `503` database unavailable. |
| `DELETE` | `/transactions/:id` | Positive integer `id` | `200 { success: true }` · `400` invalid id · `404` not found · `503` database unavailable. |

Validation: trimmed name 1–80 chars; finite positive amount ≤ `99,999,999.99` rounded to 2 decimals; `type` is `income` or `expense`; `category` is one of `food`, `transport`, `shopping`, `bills`, `leisure`, `salary`, `other`. Malformed JSON returns `400 { error: "Invalid JSON body." }`; request bodies are capped at 10 kb.

## Project structure

```text
.
├── index.html                  # Shell, theme bootstrap, balance, form, charts, toolbar, list
├── style.css                   # Light/dark tokens, Raleway + Red Hat Text, charts, responsive rules
├── script.js                   # State, charts, filters, search/sort, CSV, theme, CRUD, demo/live
├── server.js                   # Express routes, validation, DB health gate, asset allowlist
├── db.js                       # mysql2 pool + environment config
├── setup.sql                   # expense_tracker database + transactions table (with category)
├── package.json                # Scripts and backend dependencies
├── .env.example                # Environment template (placeholder password)
├── .gitignore                  # Excludes .env, password/secret names, setup SQL, logs
├── fonts/                      # Raleway + Red Hat Text woff2 subsets + OFL licenses
├── screenshots/                # desktop light, desktop dark, mobile light
├── README.md
└── WORKFLOW.md                 # Full technical + click-by-click operations guide
```

## Customization

- **Categories / colors:** add or edit entries in `CATEGORY_META` / `CATEGORY_ORDER` in `script.js`, the `<select>` options in `index.html`, `--cat-*` tokens in `style.css`, and the server/client category sets + MySQL enum.
- **Theme:** all palette tokens are under `:root` and `[data-theme="dark"]` in `style.css`.
- **Currency:** `CURRENCY_OPTIONS` / `DEFAULT_CURRENCY` in `script.js` and matching options in `index.html`.
- **Sample demo data:** `SAMPLE_TRANSACTIONS` in `script.js`.
- **Storage keys:** `expenseTracker.transactions.v1`, `expenseTracker.currency`, `expenseTracker.theme`.
- **Database:** `setup.sql` defines `transactions (id, name, amount, type, category, created_at)`.

## Engineering notes

- **Style-first design:** every new feature uses the original flat panels, square edges, Raleway/Red Hat Text, and green/red language. Dark mode swaps surfaces via tokens; chart colors use theme-aware CSS custom properties so SVGs/gradients recolor without re-rendering.
- **Mode gate:** Express injects `<meta name="expense-api" content="live|demo">` after its health check. Static hosting keeps `demo`, so no failing API request is made. If live `GET /transactions` fails, the client safely falls back to demo data.
- **Update without UPDATE privilege:** `PUT /transactions/:id` verifies the row exists, then `REPLACE INTO transactions (id, name, amount, type, category)` keeps the same id/order using `SELECT` + `INSERT` + `DELETE`.
- **Charts without a library:** income/expense totals become CSS width bars; expense categories produce a `conic-gradient` donut plus a live legend. Charts reflect the full dataset; list search/category filters apply only to the list, and CSV exports every row in the active sort order.
- **Safe rendering and SQL:** user strings are escaped in HTML, toasts use `textContent`, SQL is parameterized, bodies are capped at 10 kb, and Express serves only an explicit asset/font allowlist.
- **Performance:** self-hosted variable fonts with preload hints, inline SVG icons, no third-party requests; Lighthouse 12.8 mobile: **97 Performance · 100 Accessibility · 100 Best Practices · 100 SEO** (FCP 1.6 s, LCP 2.2 s, TBT 150 ms, CLS 0).
- **Accessibility:** 0 axe-core 4.10 violations across 10 light/dark/mobile/live/error/filter states. The donut center text (obscured from axe by its pseudo-element ring) was manually verified at **5.53:1** light and **7.96:1** dark.

## Verified

- `npm run check` — passes.
- Demo / offline / responsive suite — **48/48**: themes + persistence, currency, category filters, search/escape/combination, empty filtered state + Clear filters, all sort modes + combination, validation, category auto-sync, add, edit + cancel, delete/undo/filter reset, CSV download contents/BOM/order, reset + undo, XSS payload, negative red card + Bills charts, empty `[]` state, first income/expense from empty, 390px and 320px layouts, zero HTTP requests under `file://`.
- Real API + MySQL suite — **21/21**: assets/allowlist, empty list, POST income/expense with categories, category-aware GET, PUT (including unchanged values + category/type changes), 404/400/503 handling, 11 invalid payload cases, rounding, delete/cleanup, malformed JSON.
- Real browser + live MySQL flow — **12/12**: live empty state with empty charts, add income, expense radio auto-category + Bills save/red balance/donut, local filter + search, edit name/amount/category via PUT, reload persistence, dark theme without DB writes, delete + Undo re-POST, cleanup to empty.
- Mocked API failure/rollback suite — **9/9**: GET-only load, failed add keeps form + category, live add payload/category, failed edit keeps edit mode, successful edit category, failed delete rollback, live delete + Undo category preservation, client-only currency/theme, zero demo writes.
- axe-core 4.10 — **0 violations** across 10 states.
- Lighthouse 12.8 mobile — **97 / 100 / 100 / 100**.

## Credits

- Original **Expense Tracker** concept, layout, palette, reference HTML/CSS, and report: project author.
- [Raleway](https://fonts.google.com/specimen/Raleway) and [Red Hat Text](https://fonts.google.com/specimen/Red+Hat+Text) — SIL Open Font License; license files are in `fonts/`.
- Pencil, trash, sun/moon, search, download, and toast icons are inline SVGs.

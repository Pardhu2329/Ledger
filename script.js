/* =========================================================
   Expense Tracker
   Vanilla JavaScript — no framework, no build step.

   Style and feature direction follow the original project:
   green/red income & expense rows, running balance, edit/cancel-edit,
   delete, custom currency, and localStorage fallback. Added in the
   same style: dark theme, charts, categories/filters, search/sort,
   and CSV export.
   ========================================================= */

(function () {
  "use strict";

  const DEFAULT_CURRENCY = "$";
  const CURRENCY_OPTIONS = ["$", "₹", "€", "£"];
  const MAX_AMOUNT = 99999999.99;
  const STORAGE_KEYS = {
    transactions: "expenseTracker.transactions.v1",
    currency: "expenseTracker.currency",
    theme: "expenseTracker.theme",
  };
  const THEME_COLORS = { light: "#1a846c", dark: "#123c32" };

  const CATEGORY_META = {
    food: { label: "Food" },
    transport: { label: "Transport" },
    shopping: { label: "Shopping" },
    bills: { label: "Bills" },
    leisure: { label: "Leisure" },
    salary: { label: "Salary" },
    other: { label: "Other" },
  };
  const CATEGORY_ORDER = ["food", "transport", "shopping", "bills", "leisure", "salary", "other"];
  const EXPENSE_ONLY_CATEGORIES = new Set(["food", "transport", "shopping", "bills", "leisure"]);
  const DEFAULT_CATEGORY = { income: "salary", expense: "food" };

  // Mirrors the sample shown in the original project report.
  const SAMPLE_TRANSACTIONS = [
    { id: "sample-1", name: "Snacks", amount: 100, type: "expense", category: "food" },
    { id: "sample-2", name: "Food", amount: 400, type: "expense", category: "food" },
    { id: "sample-3", name: "Travelling", amount: 500, type: "expense", category: "transport" },
    { id: "sample-4", name: "Pocket money", amount: 2000, type: "income", category: "other" },
  ];

  const formatters = {
    amount: new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
    whole: new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }),
    compact: new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }),
    percent0: new Intl.NumberFormat("en-US", {
      style: "percent",
      maximumFractionDigits: 0,
    }),
  };

  // Sorters work on { tx, index } wrappers so ties keep original insertion order.
  const SORTERS = {
    oldest: (a, b) => a.index - b.index,
    newest: (a, b) => b.index - a.index,
    "amount-desc": (a, b) => b.tx.amount - a.tx.amount || a.index - b.index,
    "amount-asc": (a, b) => a.tx.amount - b.tx.amount || a.index - b.index,
    "name-asc": (a, b) =>
      a.tx.name.localeCompare(b.tx.name, "en", { sensitivity: "base" }) || a.index - b.index,
  };

  const SVG_OPEN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  const ICON_EDIT = `${SVG_OPEN}<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
  const ICON_TRASH = `${SVG_OPEN}<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>`;
  const ICON_CHECK_CIRCLE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7L16 9"/></svg>';
  const ICON_INFO =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  const ICON_ALERT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5V13M12 16.5h.01"/></svg>';
  const ICON_CLOSE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  const state = {
    transactions: [],
    mode: "loading", // "loading" | "api" | "demo"
    loading: true,
    submitting: false,
    editingId: null,
    currency: DEFAULT_CURRENCY,
    theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
    search: "",
    category: "all",
    sort: "oldest",
  };

  let resolveDataReady;
  const dataReady = new Promise((resolve) => {
    resolveDataReady = resolve;
  });

  // ---------- DOM references ----------

  const byId = (id) => document.getElementById(id);

  const els = {
    html: document.documentElement,
    themeMeta: byId("theme_color_meta"),
    themeToggle: byId("theme_toggle"),

    balanceCard: byId("balance_card"),
    balance: byId("balance"),
    currencySelect: byId("currency_select"),

    formPanel: document.querySelector(".form-panel"),
    formTitle: byId("form_title"),
    form: byId("transaction_form"),
    transactionName: byId("transaction_name"),
    nameError: byId("name_error"),
    income: byId("income"),
    expense: byId("expense"),
    typeError: byId("type_error"),
    transactionCategory: byId("transaction_category"),
    categoryError: byId("category_error"),
    transactionAmount: byId("transaction_amount"),
    amountError: byId("amount_error"),
    formCurrencySymbol: byId("form_currency_symbol"),
    addTransaction: byId("add_transaction"),
    submitLabel: byId("submit_label"),
    cancelEdit: byId("cancel_edit"),

    compareIncome: byId("compare_income"),
    compareExpense: byId("compare_expense"),
    compareIncomeBar: byId("compare_income_bar"),
    compareExpenseBar: byId("compare_expense_bar"),
    donut: byId("category_donut"),
    donutTotal: byId("donut_total"),
    categoryLegend: byId("category_legend"),

    countSummary: byId("count_summary"),
    searchInput: byId("search_input"),
    searchClear: byId("search_clear"),
    sortSelect: byId("sort_select"),
    exportCsv: byId("export_csv"),
    categoryFilters: byId("category_filters"),
    list: byId("list_of_transactions"),

    syncLabel: byId("sync_label"),
    resetDemoBtn: byId("reset_demo_btn"),
    toastRegion: byId("toast_region"),
  };

  const FIELD_CONFIG = {
    name: { input: els.transactionName, error: els.nameError },
    type: { input: null, error: els.typeError },
    category: { input: els.transactionCategory, error: els.categoryError },
    amount: { input: els.transactionAmount, error: els.amountError },
  };
  const FIELD_ORDER = ["name", "type", "category", "amount"];

  // ---------- Small utilities ----------

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return entities[character];
    });
  }

  function makeId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function truncate(text, maxLength) {
    const clean = String(text);
    return clean.length > maxLength ? `${clean.slice(0, maxLength - 1)}…` : clean;
  }

  function pluralize(count, singular) {
    return `${count} ${count === 1 ? singular : `${singular}s`}`;
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function formatNumber(value) {
    const safe = Number.isFinite(Number(value)) ? Math.abs(Number(value)) : 0;
    return formatters.amount.format(safe);
  }

  // Display money with the selected symbol. Optional leading + for positive values.
  function formatMoney(value, options) {
    const numeric = Number(value) || 0;
    const settings = options || {};
    let sign = "";
    if (numeric < 0) sign = "−";
    else if (settings.sign && numeric > 0) sign = "+";
    return `${sign}${state.currency}${formatNumber(numeric)}`;
  }

  function formatChartTotal(totalCents) {
    const sign = totalCents < 0 ? "−" : "";
    const absolute = Math.abs(totalCents) / 100;
    if (absolute >= 100000) {
      return `${sign}${state.currency}${formatters.compact.format(absolute)}`;
    }
    const isWhole = Math.round(Math.abs(totalCents)) % 100 === 0;
    return `${sign}${state.currency}${
      isWhole ? formatters.whole.format(absolute) : formatters.amount.format(absolute)
    }`;
  }

  function formatPercent(share) {
    return formatters.percent0.format(share);
  }

  function getCategoryLabel(slug) {
    return CATEGORY_META[slug] ? CATEGORY_META[slug].label : CATEGORY_META.other.label;
  }

  function normalizeCategory(value) {
    return typeof value === "string" && Object.prototype.hasOwnProperty.call(CATEGORY_META, value)
      ? value
      : "other";
  }

  function getCheckedType() {
    if (els.income.checked) return "income";
    if (els.expense.checked) return "expense";
    return "";
  }

  function getBalanceCents() {
    return state.transactions.reduce((total, transaction) => {
      const cents = Math.round(transaction.amount * 100);
      return total + (transaction.type === "income" ? cents : -cents);
    }, 0);
  }

  function getTotalsCents() {
    let income = 0;
    let expense = 0;
    state.transactions.forEach((transaction) => {
      const cents = Math.round(transaction.amount * 100);
      if (transaction.type === "income") income += cents;
      else expense += cents;
    });
    return { income, expense };
  }

  function buildSampleTransactions() {
    return SAMPLE_TRANSACTIONS.map((transaction) => ({ ...transaction }));
  }

  function normalizeTransaction(raw) {
    if (!raw || typeof raw !== "object") return null;

    const name = String(raw.name ?? "").trim();
    const amount = Number(raw.amount);
    const type = raw.type === "income" || raw.type === "expense" ? raw.type : null;

    if (!name || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT || !type) {
      return null;
    }

    const id =
      raw.id === undefined || raw.id === null || raw.id === ""
        ? makeId()
        : String(raw.id);

    return {
      id,
      name,
      amount: Math.round(amount * 100) / 100,
      type,
      category: normalizeCategory(raw.category),
    };
  }

  // ---------- Theme ----------

  function applyTheme(theme, persist) {
    const next = theme === "dark" ? "dark" : "light";
    state.theme = next;
    els.html.dataset.theme = next;
    const label = next === "dark" ? "Switch to light mode" : "Switch to dark mode";
    els.themeToggle.setAttribute("aria-label", label);
    els.themeToggle.title = label;
    els.themeMeta.setAttribute("content", THEME_COLORS[next]);
    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEYS.theme, next);
      } catch (error) {
        console.warn("Expense Tracker: could not save theme preference.", error);
      }
    }
  }

  function toggleTheme() {
    applyTheme(state.theme === "dark" ? "light" : "dark", true);
  }

  // ---------- Currency / demo storage ----------

  function loadCurrency() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.currency);
      if (saved && CURRENCY_OPTIONS.includes(saved)) return saved;
    } catch (error) {
      console.warn("Expense Tracker: could not read currency preference.", error);
    }
    return DEFAULT_CURRENCY;
  }

  function saveCurrency(symbol) {
    try {
      localStorage.setItem(STORAGE_KEYS.currency, symbol);
    } catch (error) {
      console.warn("Expense Tracker: could not save currency preference.", error);
    }
  }

  function persistDemoTransactions(transactions) {
    try {
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
      return true;
    } catch (error) {
      console.warn("Expense Tracker: could not save to localStorage.", error);
      return false;
    }
  }

  function loadDemoTransactions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.transactions);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map(normalizeTransaction).filter(Boolean);
        }
      }
    } catch (error) {
      console.warn("Expense Tracker: could not read local demo data.", error);
    }

    const seeded = buildSampleTransactions();
    persistDemoTransactions(seeded);
    return seeded;
  }

  // ---------- API ----------

  async function fetchWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs || 3000);
    try {
      return await fetch(url, Object.assign({}, options, { signal: controller.signal }));
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function readJson(response) {
    try {
      return await response.json();
    } catch (error) {
      return null;
    }
  }

  async function refreshFromApi() {
    const response = await fetchWithTimeout(
      "/transactions",
      { headers: { Accept: "application/json" } },
      6000
    );
    const payload = await readJson(response);
    if (!response.ok) {
      throw new Error((payload && payload.error) || "Couldn't refresh transactions.");
    }
    if (!Array.isArray(payload)) {
      throw new Error("Unexpected response from the server.");
    }
    state.transactions = payload.map(normalizeTransaction).filter(Boolean);
    state.mode = "api";
  }

  async function loadTransactions() {
    try {
      const response = await fetchWithTimeout(
        "/transactions",
        { headers: { Accept: "application/json" } },
        2800
      );
      const payload = await readJson(response);
      if (!response.ok || !Array.isArray(payload)) {
        throw new Error("Transactions API unavailable.");
      }
      state.transactions = payload.map(normalizeTransaction).filter(Boolean);
      state.mode = "api";
    } catch (error) {
      state.mode = "demo";
      state.transactions = loadDemoTransactions();
    }

    state.loading = false;
    renderAll();
    resolveDataReady();
  }

  // ---------- Rendering ----------

  function renderAll() {
    if (state.loading) return;
    pruneCategoryFilter();
    updateModeUI();
    renderBalance();
    renderCharts();
    updateFilterChips();
    renderList();
    updateExportState();
  }

  function pruneCategoryFilter() {
    if (
      state.category !== "all" &&
      !state.transactions.some((transaction) => transaction.category === state.category)
    ) {
      state.category = "all";
    }
  }

  function updateModeUI() {
    const isLive = state.mode === "api";
    els.syncLabel.textContent = isLive
      ? "Live mode · MySQL"
      : "Demo mode · saved in this browser";
    els.syncLabel.title = isLive
      ? "Connected to your MySQL database."
      : "No database connected — transactions are saved in this browser.";
    els.resetDemoBtn.hidden = isLive;
  }

  function renderBalance() {
    const balanceCents = getBalanceCents();
    els.balanceCard.classList.toggle("negative", balanceCents < 0);
    els.balance.textContent = formatMoney(balanceCents / 100);
    els.formCurrencySymbol.textContent = state.currency;
    if (CURRENCY_OPTIONS.includes(state.currency)) {
      els.currencySelect.value = state.currency;
    }
  }

  function renderCharts() {
    const totals = getTotalsCents();
    const maxCents = Math.max(totals.income, totals.expense, 1);
    const incomeWidth =
      totals.income > 0 ? Math.max(4, Math.round((totals.income / maxCents) * 1000) / 10) : 0;
    const expenseWidth =
      totals.expense > 0 ? Math.max(4, Math.round((totals.expense / maxCents) * 1000) / 10) : 0;

    els.compareIncome.textContent =
      totals.income > 0 ? formatMoney(totals.income / 100, { sign: true }) : formatMoney(0);
    els.compareExpense.textContent =
      totals.expense > 0 ? formatMoney(-totals.expense / 100) : formatMoney(0);
    els.compareIncomeBar.style.width = `${incomeWidth}%`;
    els.compareExpenseBar.style.width = `${expenseWidth}%`;

    // Spending by category (expenses only, full dataset regardless of list filters).
    const expenseByCategory = new Map();
    state.transactions.forEach((transaction) => {
      if (transaction.type !== "expense") return;
      const cents = Math.round(transaction.amount * 100);
      expenseByCategory.set(
        transaction.category,
        (expenseByCategory.get(transaction.category) || 0) + cents
      );
    });

    const entries = CATEGORY_ORDER.map((slug) => ({
      slug,
      label: getCategoryLabel(slug),
      cents: expenseByCategory.get(slug) || 0,
    }))
      .filter((entry) => entry.cents > 0)
      .sort((a, b) => b.cents - a.cents || CATEGORY_ORDER.indexOf(a.slug) - CATEGORY_ORDER.indexOf(b.slug));

    const totalExpenseCents = entries.reduce((sum, entry) => sum + entry.cents, 0);
    els.donutTotal.textContent = formatChartTotal(totalExpenseCents);

    if (entries.length === 0) {
      els.donut.classList.add("is_empty");
      els.donut.style.background = "";
      els.donut.setAttribute("aria-label", "No expenses by category yet.");
      els.categoryLegend.innerHTML =
        '<li class="legend_empty">No expenses yet. Expense categories will appear here.</li>';
      return;
    }

    els.donut.classList.remove("is_empty");
    let cursor = 0;
    const stops = entries.map((entry, index) => {
      const start = cursor;
      cursor += (entry.cents / totalExpenseCents) * 100;
      const end = index === entries.length - 1 ? 100 : cursor;
      return `var(--cat-${entry.slug}) ${start.toFixed(2)}% ${end.toFixed(2)}%`;
    });
    els.donut.style.background = `conic-gradient(${stops.join(", ")})`;
    els.donut.setAttribute(
      "aria-label",
      `Spending by category, total ${formatMoney(totalExpenseCents / 100)}: ${entries
        .map(
          (entry) =>
            `${entry.label} ${formatPercent(entry.cents / totalExpenseCents)} (${formatMoney(entry.cents / 100)})`
        )
        .join(", ")}.`
    );

    els.categoryLegend.innerHTML = entries
      .map(
        (entry) => `
          <li>
            <span class="legend_dot" style="--cat-color:var(--cat-${entry.slug})" aria-hidden="true"></span>
            <span class="legend_name">${escapeHTML(entry.label)}</span>
            <span class="legend_pct">${formatPercent(entry.cents / totalExpenseCents)}</span>
            <span class="legend_amount">${formatMoney(entry.cents / 100)}</span>
          </li>`
      )
      .join("");
  }

  function updateFilterChips() {
    const total = state.transactions.length;
    if (total === 0) {
      els.categoryFilters.hidden = true;
      els.categoryFilters.innerHTML = "";
      return;
    }

    const counts = {};
    CATEGORY_ORDER.forEach((slug) => {
      counts[slug] = 0;
    });
    state.transactions.forEach((transaction) => {
      counts[transaction.category] += 1;
    });

    const chips = [{ slug: "all", label: "All", count: total }].concat(
      CATEGORY_ORDER.filter((slug) => counts[slug] > 0).map((slug) => ({
        slug,
        label: getCategoryLabel(slug),
        count: counts[slug],
      }))
    );

    els.categoryFilters.hidden = false;
    els.categoryFilters.innerHTML = chips
      .map((chip) => {
        const active = state.category === chip.slug;
        return `<button type="button" class="filter_chip${active ? " is_active" : ""}" data-category="${chip.slug}" aria-pressed="${active}">${escapeHTML(chip.label)} <span class="filter_count">${chip.count}</span></button>`;
      })
      .join("");
  }

  function setCategoryFilter(slug) {
    if (state.category === slug) return;
    state.category = slug;
    els.categoryFilters.querySelectorAll(".filter_chip").forEach((chip) => {
      const active = chip.dataset.category === slug;
      chip.classList.toggle("is_active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
    renderList();
  }

  function getFilteredSorted() {
    const query = state.search.trim().toLowerCase();
    const entries = state.transactions
      .map((transaction, index) => ({ tx: transaction, index }))
      .filter(({ tx }) => {
        if (state.category !== "all" && tx.category !== state.category) return false;
        if (!query) return true;
        const haystack = `${tx.name} ${getCategoryLabel(tx.category)} ${tx.type}`.toLowerCase();
        return haystack.includes(query);
      });

    const sorter = SORTERS[state.sort] || SORTERS.oldest;
    entries.sort(sorter);
    return entries.map((entry) => entry.tx);
  }

  function renderList() {
    const total = state.transactions.length;
    const filtered = getFilteredSorted();
    const filtering = state.search.trim() !== "" || state.category !== "all";

    els.countSummary.textContent = filtering
      ? `${filtered.length} of ${pluralize(total, "transaction")}`
      : pluralize(total, "transaction");

    if (filtered.length === 0) {
      if (total === 0) {
        els.list.innerHTML =
          '<li class="empty_transactions">No transactions yet. Add your first income or expense above.</li>';
      } else {
        els.list.innerHTML =
          '<li class="empty_transactions"><span>No transactions match your filters.</span><button type="button" class="btn_clear_filters">Clear filters</button></li>';
      }
      return;
    }

    const editingId = state.editingId === null ? null : String(state.editingId);

    els.list.innerHTML = filtered
      .map((transaction) => {
        const isIncome = transaction.type === "income";
        const typeLabel = isIncome ? "Income" : "Expense";
        const typeClass = isIncome ? "income" : "expense";
        const sign = isIncome ? "+" : "−";
        const safeId = escapeHTML(String(transaction.id));
        const safeName = escapeHTML(transaction.name);
        const categoryLabel = getCategoryLabel(transaction.category);
        const isEditing = editingId !== null && editingId === String(transaction.id);

        return `
          <li class="transaction ${typeClass}${isEditing ? " is-editing" : ""}" data-id="${safeId}">
            <p class="name">
              <span class="sr-only">${typeLabel}: </span>${safeName}<span class="tx_category">${escapeHTML(categoryLabel)}</span>
            </p>
            <div class="right">
              <p class="tx_amount">
                <span class="sr-only">Amount </span>${sign}${escapeHTML(state.currency)}${formatNumber(transaction.amount)}
              </p>
              <button
                type="button"
                class="link edit_btn"
                data-id="${safeId}"
                aria-label="Edit ${isIncome ? "income" : "expense"} transaction: ${safeName}"
                title="Edit transaction"
              >${ICON_EDIT}</button>
              <button
                type="button"
                class="link delete_btn"
                data-id="${safeId}"
                aria-label="Delete transaction: ${safeName}"
                title="Delete transaction"
              >${ICON_TRASH}</button>
            </div>
          </li>`;
      })
      .join("");
  }

  function updateExportState() {
    const hasTransactions = state.transactions.length > 0;
    els.exportCsv.disabled = !hasTransactions;
    els.exportCsv.title = hasTransactions
      ? "Download all transactions as a CSV file"
      : "Add a transaction to enable CSV export";
  }

  // ---------- Form state ----------

  function resetFormFields() {
    els.transactionName.value = "";
    els.transactionAmount.value = "";
    els.income.checked = true;
    els.expense.checked = false;
    els.transactionCategory.value = DEFAULT_CATEGORY.income;
    clearAllErrors();
  }

  function updateFormMode() {
    const editing = state.editingId !== null;
    els.formTitle.textContent = editing ? "Edit transaction" : "Add new transaction";
    els.cancelEdit.hidden = !editing;
    if (!state.submitting) {
      els.submitLabel.textContent = editing ? "Update Transaction" : "Add Transaction";
    }
  }

  function setSubmitting(isSubmitting) {
    state.submitting = isSubmitting;
    els.addTransaction.disabled = isSubmitting;
    els.cancelEdit.disabled = isSubmitting;
    if (isSubmitting) {
      els.submitLabel.textContent = state.editingId !== null ? "Updating…" : "Saving…";
    } else {
      els.submitLabel.textContent =
        state.editingId !== null ? "Update Transaction" : "Add Transaction";
    }
  }

  function setFieldError(name, message) {
    const config = FIELD_CONFIG[name];
    if (!config) return;

    config.error.textContent = message;
    config.error.hidden = false;

    if (config.input) {
      config.input.setAttribute("aria-invalid", "true");
      const group = config.input.closest(".form-group");
      if (group) group.classList.add("has-error");
    } else {
      [els.income, els.expense].forEach((radio) => radio.setAttribute("aria-invalid", "true"));
      const group = els.typeError.closest(".form-group");
      if (group) group.classList.add("has-error");
    }
  }

  function clearFieldError(name) {
    const config = FIELD_CONFIG[name];
    if (!config) return;

    config.error.textContent = "";
    config.error.hidden = true;

    if (config.input) {
      config.input.removeAttribute("aria-invalid");
      const group = config.input.closest(".form-group");
      if (group) group.classList.remove("has-error");
    } else {
      [els.income, els.expense].forEach((radio) => radio.removeAttribute("aria-invalid"));
      const group = els.typeError.closest(".form-group");
      if (group) group.classList.remove("has-error");
    }
  }

  function clearAllErrors() {
    FIELD_ORDER.forEach(clearFieldError);
  }

  function focusField(name) {
    if (name === "type") {
      els.income.focus();
    } else if (FIELD_CONFIG[name] && FIELD_CONFIG[name].input) {
      FIELD_CONFIG[name].input.focus();
    }
  }

  function syncCategoryForType(type) {
    const current = els.transactionCategory.value;
    if (type === "income" && EXPENSE_ONLY_CATEGORIES.has(current)) {
      els.transactionCategory.value = DEFAULT_CATEGORY.income;
    } else if (type === "expense" && current === DEFAULT_CATEGORY.income) {
      els.transactionCategory.value = DEFAULT_CATEGORY.expense;
    } else if (!Object.prototype.hasOwnProperty.call(CATEGORY_META, current)) {
      els.transactionCategory.value = DEFAULT_CATEGORY[type] || "other";
    }
  }

  function readForm() {
    return {
      name: els.transactionName.value.trim(),
      type: getCheckedType(),
      category: els.transactionCategory.value,
      amount: els.transactionAmount.value.trim(),
    };
  }

  function validateForm(data) {
    const errors = {};

    if (!data.name) {
      errors.name = "Enter a transaction name.";
    } else if (data.name.length > 80) {
      errors.name = "Keep the name under 80 characters.";
    }

    if (data.type !== "income" && data.type !== "expense") {
      errors.type = "Choose income or expense.";
    }

    if (!data.category || !Object.prototype.hasOwnProperty.call(CATEGORY_META, data.category)) {
      errors.category = "Choose a category.";
    }

    const amount = Number(data.amount);
    if (!data.amount) {
      errors.amount = "Enter an amount.";
    } else if (!Number.isFinite(amount) || amount <= 0) {
      errors.amount = "Enter an amount greater than 0.";
    } else if (amount > MAX_AMOUNT) {
      errors.amount = "That amount is too large.";
    }

    return errors;
  }

  // ---------- Edit / cancel ----------

  function enterEditMode(id) {
    if (state.submitting) return;
    const transaction = state.transactions.find((item) => String(item.id) === String(id));
    if (!transaction) return;

    state.editingId = transaction.id;
    els.transactionName.value = transaction.name;
    els.transactionAmount.value = Number(transaction.amount).toFixed(2);
    if (transaction.type === "income") {
      els.income.checked = true;
    } else {
      els.expense.checked = true;
    }
    els.transactionCategory.value = normalizeCategory(transaction.category);

    clearAllErrors();
    updateFormMode();
    renderList();

    const rect = els.formPanel.getBoundingClientRect();
    const reduceMotion = prefersReducedMotion();
    const needsScroll = rect.top < 8 || rect.bottom > window.innerHeight;

    if (needsScroll) {
      els.formPanel.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "center",
      });
    }

    window.setTimeout(
      () => {
        els.transactionName.focus({ preventScroll: true });
        els.transactionName.select();
      },
      needsScroll && !reduceMotion ? 320 : 0
    );
  }

  function handleCancelEdit() {
    if (state.submitting || state.editingId === null) return;
    state.editingId = null;
    resetFormFields();
    updateFormMode();
    renderList();
    els.transactionName.focus({ preventScroll: true });
  }

  // ---------- Submit (add + update) ----------

  async function handleSubmit(event) {
    event.preventDefault();
    if (state.submitting) return;

    clearAllErrors();
    const form = readForm();
    const errors = validateForm(form);
    const firstInvalid = FIELD_ORDER.find((name) => errors[name]);

    if (firstInvalid) {
      Object.keys(errors).forEach((name) => setFieldError(name, errors[name]));
      focusField(firstInvalid);
      return;
    }

    const payload = {
      name: form.name,
      type: form.type,
      category: form.category,
      amount: Math.round(Number(form.amount) * 100) / 100,
    };
    const editingId = state.editingId;
    const wasEditing = editingId !== null;

    setSubmitting(true);

    try {
      if (state.loading) await dataReady;

      let storageFailed = false;
      let needsRefresh = false;

      if (state.mode === "api") {
        const url = wasEditing
          ? `/transactions/${encodeURIComponent(String(editingId))}`
          : "/transactions";
        const method = wasEditing ? "PUT" : "POST";
        const response = await fetchWithTimeout(
          url,
          {
            method,
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(payload),
          },
          8000
        );
        const body = await readJson(response);
        if (!response.ok) {
          throw new Error(
            (body && body.error) ||
              (wasEditing
                ? "Couldn't update that transaction. Please try again."
                : "Couldn't add that transaction. Please try again.")
          );
        }

        const saved = body && body.transaction ? normalizeTransaction(body.transaction) : null;
        if (saved) {
          if (wasEditing) {
            const index = state.transactions.findIndex(
              (item) => String(item.id) === String(editingId)
            );
            if (index === -1) state.transactions.push(saved);
            else state.transactions[index] = saved;
          } else {
            state.transactions.push(saved);
          }
        } else {
          needsRefresh = true;
        }
      } else if (wasEditing) {
        const index = state.transactions.findIndex(
          (item) => String(item.id) === String(editingId)
        );
        if (index === -1) throw new Error("That transaction no longer exists.");
        state.transactions[index] = Object.assign({}, state.transactions[index], payload);
        storageFailed = !persistDemoTransactions(state.transactions);
      } else {
        state.transactions.push(Object.assign({ id: makeId() }, payload));
        storageFailed = !persistDemoTransactions(state.transactions);
      }

      if (needsRefresh) await refreshFromApi();

      state.editingId = null;
      resetFormFields();
      updateFormMode();
      renderAll();

      const message = storageFailed
        ? wasEditing
          ? "Transaction updated for this session. Browser storage is unavailable."
          : "Transaction added for this session. Browser storage is unavailable."
        : wasEditing
          ? "Transaction updated."
          : "Transaction added.";

      showToast(message, storageFailed ? "info" : "success");
      els.transactionName.focus({ preventScroll: true });
    } catch (error) {
      const message =
        error && error.name === "AbortError"
          ? "That took too long. Check the server and try again."
          : (error && error.message) || "Something went wrong. Please try again.";
      showToast(message, "error");
    } finally {
      setSubmitting(false);
      updateFormMode();
    }
  }

  // ---------- Delete + undo ----------

  function focusAfterDelete(index) {
    const buttons = els.list.querySelectorAll(".delete_btn");
    if (buttons.length > 0) {
      buttons[Math.min(index, buttons.length - 1)].focus({ preventScroll: true });
    } else {
      els.transactionName.focus({ preventScroll: true });
    }
  }

  function cancelEditIfDeleted(transactionId) {
    if (state.editingId !== null && String(state.editingId) === String(transactionId)) {
      state.editingId = null;
      resetFormFields();
      updateFormMode();
    }
  }

  async function restoreTransaction(removed, index) {
    if (state.mode === "demo") {
      const position = Math.min(
        typeof index === "number" ? index : state.transactions.length,
        state.transactions.length
      );
      state.transactions.splice(position, 0, removed);
      const stored = persistDemoTransactions(state.transactions);
      renderAll();
      showToast(
        stored ? "Transaction restored." : "Transaction restored for this session.",
        "success"
      );
      return;
    }

    try {
      const response = await fetchWithTimeout(
        "/transactions",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            name: removed.name,
            amount: removed.amount,
            type: removed.type,
            category: removed.category,
          }),
        },
        8000
      );
      const body = await readJson(response);
      if (!response.ok) {
        throw new Error((body && body.error) || "Couldn't restore that transaction.");
      }

      const saved = body && body.transaction ? normalizeTransaction(body.transaction) : null;
      if (saved) state.transactions.push(saved);
      else await refreshFromApi();

      renderAll();
      showToast("Transaction restored.", "success");
    } catch (error) {
      const message =
        error && error.name === "AbortError"
          ? "Restore timed out. Please try again."
          : (error && error.message) || "Couldn't restore that transaction.";
      showToast(message, "error");
    }
  }

  async function handleDelete(id) {
    if (state.submitting) return;
    const index = state.transactions.findIndex((item) => String(item.id) === String(id));
    if (index === -1) return;

    const [removed] = state.transactions.splice(index, 1);
    cancelEditIfDeleted(removed.id);
    const toastText = `Deleted “${truncate(removed.name, 34)}”.`;

    if (state.mode === "demo") {
      persistDemoTransactions(state.transactions);
      renderAll();
      focusAfterDelete(index);
      showToast(toastText, "info", {
        actionLabel: "Undo",
        onAction: () => restoreTransaction(removed, index),
      });
      return;
    }

    // Optimistic update for live mode; roll back if the server rejects it.
    renderAll();
    focusAfterDelete(index);

    try {
      const response = await fetchWithTimeout(
        `/transactions/${encodeURIComponent(String(removed.id))}`,
        { method: "DELETE", headers: { Accept: "application/json" } },
        8000
      );
      const body = await readJson(response);
      if (!response.ok) {
        throw new Error((body && body.error) || "Couldn't delete that transaction.");
      }
    } catch (error) {
      state.transactions.splice(Math.min(index, state.transactions.length), 0, removed);
      renderAll();
      const message =
        error && error.name === "AbortError"
          ? "Delete timed out. Please try again."
          : (error && error.message) || "Couldn't delete that transaction.";
      showToast(message, "error");
      return;
    }

    showToast(toastText, "info", {
      actionLabel: "Undo",
      onAction: () => restoreTransaction(removed),
    });
  }

  function clearSearch() {
    state.search = "";
    els.searchInput.value = "";
    els.searchClear.hidden = true;
    renderList();
  }

  function clearFilters() {
    state.search = "";
    state.category = "all";
    els.searchInput.value = "";
    els.searchClear.hidden = true;
    updateFilterChips();
    renderList();
    els.searchInput.focus();
  }

  function resetFilterControls() {
    state.search = "";
    state.category = "all";
    state.sort = "oldest";
    els.searchInput.value = "";
    els.searchClear.hidden = true;
    els.sortSelect.value = "oldest";
  }

  function handleListClick(event) {
    const editButton = event.target.closest(".edit_btn");
    if (editButton) {
      enterEditMode(editButton.dataset.id);
      return;
    }

    const deleteButton = event.target.closest(".delete_btn");
    if (deleteButton) {
      handleDelete(deleteButton.dataset.id);
      return;
    }

    if (event.target.closest(".btn_clear_filters")) {
      clearFilters();
    }
  }

  // ---------- CSV export ----------

  function csvCell(value) {
    let text = String(value ?? "");
    // Prevent spreadsheet formula injection in text fields.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    if (/[",\r\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  }

  function sortAllForExport() {
    const entries = state.transactions.map((transaction, index) => ({ tx: transaction, index }));
    entries.sort(SORTERS[state.sort] || SORTERS.oldest);
    return entries.map((entry) => entry.tx);
  }

  function exportCSV() {
    if (state.transactions.length === 0) {
      showToast("Add a transaction first, then export it.", "info");
      return;
    }

    const rows = sortAllForExport().map((transaction) => [
      transaction.name,
      transaction.amount.toFixed(2),
      transaction.type,
      getCategoryLabel(transaction.category),
    ]);

    const csv = [["Name", "Amount", "Type", "Category"], ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `expense-tracker-${todayISO()}.csv`;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);

    showToast(`Exported ${pluralize(rows.length, "transaction")} to CSV.`, "success");
  }

  // ---------- Currency, filters, sorting, demo reset ----------

  function handleCurrencyChange() {
    const value = CURRENCY_OPTIONS.includes(els.currencySelect.value)
      ? els.currencySelect.value
      : DEFAULT_CURRENCY;
    state.currency = value;
    saveCurrency(value);
    renderBalance();
    renderCharts();
    renderList();
  }

  function resetDemoData() {
    if (state.mode !== "demo" || state.submitting) return;

    const previous = state.transactions.slice();
    state.editingId = null;
    resetFormFields();
    updateFormMode();
    resetFilterControls();
    state.transactions = buildSampleTransactions();
    persistDemoTransactions(state.transactions);
    renderAll();

    showToast("Demo data reset to the sample transactions.", "info", {
      actionLabel: "Undo",
      onAction: () => {
        state.transactions = previous;
        persistDemoTransactions(state.transactions);
        renderAll();
        showToast("Previous demo data restored.", "success");
      },
    });
  }

  // ---------- Toast ----------

  let toastTimer = null;

  function dismissToast(toast) {
    if (!toast || !toast.isConnected) return;
    window.clearTimeout(toastTimer);
    toast.remove();
  }

  function showToast(message, type, options) {
    const settings = options || {};
    const variant = type || "success";
    const toast = document.createElement("div");
    toast.className = `toast${variant === "error" ? " is-error" : variant === "info" ? " is-info" : ""}`;

    const iconHTML =
      variant === "error" ? ICON_ALERT : variant === "info" ? ICON_INFO : ICON_CHECK_CIRCLE;
    toast.innerHTML = `<span class="toast_icon" aria-hidden="true">${iconHTML}</span><span class="toast_message"></span>`;
    toast.querySelector(".toast_message").textContent = message;

    if (settings.actionLabel && typeof settings.onAction === "function") {
      const actionButton = document.createElement("button");
      actionButton.type = "button";
      actionButton.className = "toast_action";
      actionButton.textContent = settings.actionLabel;
      actionButton.addEventListener("click", async () => {
        if (actionButton.disabled) return;
        actionButton.disabled = true;
        dismissToast(toast);
        await settings.onAction();
      });
      toast.appendChild(actionButton);
    }

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "toast_close";
    closeButton.setAttribute("aria-label", "Dismiss notification");
    closeButton.innerHTML = ICON_CLOSE;
    closeButton.addEventListener("click", () => dismissToast(toast));
    toast.appendChild(closeButton);

    window.clearTimeout(toastTimer);
    els.toastRegion.innerHTML = "";
    els.toastRegion.appendChild(toast);

    const ttl =
      settings.duration ||
      (settings.actionLabel ? 6500 : variant === "error" ? 5200 : 3800);
    toastTimer = window.setTimeout(() => dismissToast(toast), ttl);
  }

  // ---------- Events and init ----------

  function bindEvents() {
    els.themeToggle.addEventListener("click", toggleTheme);
    els.form.addEventListener("submit", handleSubmit);
    els.cancelEdit.addEventListener("click", handleCancelEdit);
    els.list.addEventListener("click", handleListClick);
    els.currencySelect.addEventListener("change", handleCurrencyChange);
    els.resetDemoBtn.addEventListener("click", resetDemoData);
    els.exportCsv.addEventListener("click", exportCSV);

    els.transactionName.addEventListener("input", () => clearFieldError("name"));
    els.transactionAmount.addEventListener("input", () => clearFieldError("amount"));
    els.transactionCategory.addEventListener("change", () => clearFieldError("category"));
    [els.income, els.expense].forEach((radio) => {
      radio.addEventListener("change", () => {
        clearFieldError("type");
        syncCategoryForType(getCheckedType());
      });
    });

    els.searchInput.addEventListener("input", () => {
      state.search = els.searchInput.value;
      els.searchClear.hidden = state.search.length === 0;
      renderList();
    });
    els.searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && state.search) {
        event.preventDefault();
        clearSearch();
      }
    });
    els.searchClear.addEventListener("click", () => {
      clearSearch();
      els.searchInput.focus();
    });

    els.sortSelect.addEventListener("change", () => {
      state.sort = els.sortSelect.value;
      renderList();
    });

    els.categoryFilters.addEventListener("click", (event) => {
      const chip = event.target.closest(".filter_chip");
      if (!chip) return;
      setCategoryFilter(chip.dataset.category);
    });
  }

  function init() {
    applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light", false);
    state.currency = loadCurrency();
    if (CURRENCY_OPTIONS.includes(state.currency)) {
      els.currencySelect.value = state.currency;
    }
    clearAllErrors();
    updateFormMode();
    bindEvents();

    const apiMeta = document.querySelector('meta[name="expense-api"]');
    if (apiMeta && apiMeta.content === "live") {
      loadTransactions();
    } else {
      state.mode = "demo";
      state.transactions = loadDemoTransactions();
      state.loading = false;
      renderAll();
      resolveDataReady();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

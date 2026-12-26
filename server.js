require("dotenv").config();

const fs = require("fs");
const path = require("path");
const express = require("express");
const db = require("./db");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const TRANSACTION_TYPES = new Set(["income", "expense"]);
const CATEGORIES = new Set([
  "food",
  "transport",
  "shopping",
  "bills",
  "leisure",
  "salary",
  "other",
]);
const MAX_AMOUNT = 99999999.99;

const INDEX_HTML = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const API_META_PATTERN = /<meta name="expense-api" content="[^"]*" \/>/;

// Only these front-end assets are exposed. Keeping them at the project root
// means the UI also works as a static site (GitHub Pages, Netlify, etc.).
const CLIENT_FILES = {
  "/style.css": "style.css",
  "/script.js": "script.js",
  "/fonts/raleway-latin.woff2": "fonts/raleway-latin.woff2",
  "/fonts/raleway-latin-ext.woff2": "fonts/raleway-latin-ext.woff2",
  "/fonts/red-hat-text-latin.woff2": "fonts/red-hat-text-latin.woff2",
  "/fonts/red-hat-text-latin-ext.woff2": "fonts/red-hat-text-latin-ext.woff2",
};

app.disable("x-powered-by");
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

// Serve the front end. The page is told whether a live database is reachable:
// static hosts keep the built-in "demo" flag, while Express upgrades it to
// "live" when MySQL answers, so the browser only calls the API when it exists.
app.get(["/", "/index.html"], (req, res) => {
  checkDatabase((available) => {
    const mode = available ? "live" : "demo";
    const html = INDEX_HTML.replace(
      API_META_PATTERN,
      `<meta name="expense-api" content="${mode}" />`
    );
    res.type("html").send(html);
  });
});

for (const [route, file] of Object.entries(CLIENT_FILES)) {
  app.get(route, (req, res) => {
    res.sendFile(path.join(__dirname, file));
  });
}

function checkDatabase(callback) {
  let finished = false;
  const finish = (available) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    callback(available);
  };
  const timer = setTimeout(() => finish(false), 750);
  try {
    db.query("SELECT 1", (err) => finish(!err));
  } catch (error) {
    finish(false);
  }
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validateTransaction(body) {
  const input = body || {};
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const amount = Number(input.amount);
  const type = input.type;
  const category = input.category;

  if (!name || name.length > 80) {
    return { error: "Name must be between 1 and 80 characters." };
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    return { error: "Amount must be a positive number." };
  }
  if (!TRANSACTION_TYPES.has(type)) {
    return { error: "Type must be income or expense." };
  }
  if (!CATEGORIES.has(category)) {
    return { error: "Category must be one of: food, transport, shopping, bills, leisure, salary, other." };
  }

  return {
    value: {
      name,
      amount: Math.round(amount * 100) / 100,
      type,
      category,
    },
  };
}

function handleDbError(res, label, error) {
  console.error(`${label}:`, error.code || error.message || error);
  if (res.headersSent) return;
  res.status(503).json({ error: "Database unavailable. Please try again." });
}

// List every transaction in creation order.
app.get("/transactions", (req, res) => {
  const query = "SELECT id, name, amount, type, category FROM transactions ORDER BY id ASC";
  db.query(query, (err, results) => {
    if (err) return handleDbError(res, "Error fetching transactions", err);
    res.json(results);
  });
});

// Add a transaction.
app.post("/transactions", (req, res) => {
  const parsed = validateTransaction(req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const { name, amount, type, category } = parsed.value;
  const query = "INSERT INTO transactions (name, amount, type, category) VALUES (?, ?, ?, ?)";
  db.query(query, [name, amount, type, category], (err, result) => {
    if (err) return handleDbError(res, "Error inserting transaction", err);
    res.status(201).json({
      success: true,
      transaction: { id: result.insertId, name, amount, type, category },
    });
  });
});

// Update an existing transaction.
app.put("/transactions/:id", (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid transaction id." });
  }

  const parsed = validateTransaction(req.body);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const { name, amount, type, category } = parsed.value;

  // The dedicated app user has SELECT + INSERT + DELETE + DDL rights, but no
  // table-level UPDATE grant. Verify the row exists, then REPLACE it with the
  // same id (REPLACE needs only INSERT + DELETE and is atomic).
  db.query("SELECT id FROM transactions WHERE id = ?", [id], (findErr, rows) => {
    if (findErr) return handleDbError(res, "Error looking up transaction", findErr);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: "Transaction not found." });
    }

    const query =
      "REPLACE INTO transactions (id, name, amount, type, category) VALUES (?, ?, ?, ?, ?)";
    db.query(query, [id, name, amount, type, category], (err) => {
      if (err) return handleDbError(res, "Error updating transaction", err);
      res.json({ success: true, transaction: { id, name, amount, type, category } });
    });
  });
});

// Delete a transaction.
app.delete("/transactions/:id", (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "Invalid transaction id." });
  }

  db.query("DELETE FROM transactions WHERE id = ?", [id], (err, result) => {
    if (err) return handleDbError(res, "Error deleting transaction", err);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Transaction not found." });
    }
    res.json({ success: true });
  });
});

// Keep API failures as JSON instead of Express's default HTML error page.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body." });
  }
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body is too large." });
  }
  console.error("Unhandled server error:", err);
  res.status(500).json({ error: "Something went wrong." });
});

const server = app.listen(PORT, () => {
  console.log(`Expense Tracker running at http://localhost:${PORT}`);
});

// Keep the process alive with a clear message if the port is already taken.
server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Set PORT in .env to use another port.`);
    process.exit(1);
  }
  throw error;
});

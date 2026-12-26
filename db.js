require("dotenv").config();

const mysql = require("mysql2");

// A pool reconnects automatically if MySQL starts after the server, and fails
// fast with a clear error when the database is offline or credentials are wrong.
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "expense_tracker",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 4000,
  dateStrings: true,
});

db.getConnection((err, connection) => {
  if (err) {
    console.error("MySQL connection error:", err.code || err.message);
    console.error(
      "Starting without a database. The front end will use local demo mode until MySQL is available."
    );
    return;
  }
  console.log("Connected to MySQL");
  connection.release();
});

db.on("error", (err) => {
  console.error("MySQL error:", err.code || err.message);
});

module.exports = db;

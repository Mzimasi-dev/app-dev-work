const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'payspace.db'));

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'employee',
    department TEXT,
    job_title TEXT,
    salary REAL DEFAULT 0,
    start_date TEXT,
    status TEXT DEFAULT 'active',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS leave_balances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    leave_type TEXT NOT NULL,
    total_days INTEGER DEFAULT 0,
    used_days INTEGER DEFAULT 0,
    year INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, leave_type, year)
  );

  CREATE TABLE IF NOT EXISTS leave_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    leave_type TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    days_requested INTEGER NOT NULL,
    reason TEXT,
    status TEXT DEFAULT 'pending',
    approved_by INTEGER,
    approved_at TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS payslips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    period_month INTEGER NOT NULL,
    period_year INTEGER NOT NULL,
    basic_salary REAL NOT NULL,
    overtime REAL DEFAULT 0,
    bonus REAL DEFAULT 0,
    allowances REAL DEFAULT 0,
    gross_pay REAL NOT NULL,
    tax REAL DEFAULT 0,
    uif REAL DEFAULT 0,
    other_deductions REAL DEFAULT 0,
    total_deductions REAL NOT NULL,
    net_pay REAL NOT NULL,
    notes TEXT,
    generated_by INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

const adminExists = db.prepare('SELECT id FROM users WHERE role = ?').get('hr');
if (!adminExists) {
  const bcrypt = require('bcryptjs');
  const hashed = bcrypt.hashSync('admin123', 10);
  db.prepare(`
    INSERT INTO users (employee_id, name, email, password, role, job_title, department, salary, start_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('HR001', 'HR Admin', 'hr@company.com', hashed, 'hr', 'HR Manager', 'Human Resources', 50000, '2024-01-01');

  const emp = db.prepare(`
    INSERT INTO users (employee_id, name, email, password, role, job_title, department, salary, start_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run('DEV001', 'Jane Smith', 'jane@company.com', bcrypt.hashSync('password123', 10), 'employee', 'Senior Developer', 'Development', 45000, '2024-01-15');

  const leaveTypes = [
    { type: 'Annual', days: 15 },
    { type: 'Sick', days: 10 },
    { type: 'Family Responsibility', days: 3 }
  ];
  const year = new Date().getFullYear();
  for (const lt of leaveTypes) {
    db.prepare('INSERT OR IGNORE INTO leave_balances (user_id, leave_type, total_days, used_days, year) VALUES (?, ?, ?, ?, ?)')
      .run(emp.lastInsertRowid, lt.type, lt.days, 0, year);
  }
}

module.exports = db;

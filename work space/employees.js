const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db');

function requireHR(req, res, next) {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  next();
}

router.get('/', requireHR, (req, res) => {
  const employees = db.prepare(`
    SELECT id, employee_id, name, email, role, department, job_title, salary, start_date, status, created_at
    FROM users ORDER BY name ASC
  `).all();
  res.json(employees);
});

router.get('/:id', requireHR, (req, res) => {
  const emp = db.prepare('SELECT id, employee_id, name, email, role, department, job_title, salary, start_date, status FROM users WHERE id = ?').get(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  const balances = db.prepare('SELECT * FROM leave_balances WHERE user_id = ? AND year = ?').all(emp.id, new Date().getFullYear());
  res.json({ ...emp, leave_balances: balances });
});

router.post('/', requireHR, (req, res) => {
  const { name, email, employee_id, job_title, department, salary, start_date, role = 'employee' } = req.body;
  if (!name || !email || !employee_id) return res.status(400).json({ error: 'Name, email, and employee ID are required' });

  const existing = db.prepare('SELECT id FROM users WHERE email = ? OR employee_id = ?').get(email, employee_id);
  if (existing) return res.status(409).json({ error: 'Email or employee ID already exists' });

  const tempPassword = bcrypt.hashSync('Welcome@123', 10);
  const result = db.prepare(`
    INSERT INTO users (employee_id, name, email, password, role, job_title, department, salary, start_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(employee_id, name, email, tempPassword, role, job_title, department, salary || 0, start_date || new Date().toISOString().split('T')[0]);

  const year = new Date().getFullYear();
  const defaultLeave = [
    { type: 'Annual', days: 15 },
    { type: 'Sick', days: 10 },
    { type: 'Family Responsibility', days: 3 }
  ];
  for (const lt of defaultLeave) {
    db.prepare('INSERT INTO leave_balances (user_id, leave_type, total_days, used_days, year) VALUES (?, ?, ?, ?, ?)')
      .run(result.lastInsertRowid, lt.type, lt.days, 0, year);
  }

  res.status(201).json({ message: 'Employee added', id: result.lastInsertRowid, temp_password: 'Welcome@123' });
});

router.put('/:id', requireHR, (req, res) => {
  const { name, email, job_title, department, salary, start_date, status } = req.body;
  const emp = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });

  db.prepare(`
    UPDATE users SET name = COALESCE(?, name), email = COALESCE(?, email),
    job_title = COALESCE(?, job_title), department = COALESCE(?, department),
    salary = COALESCE(?, salary), start_date = COALESCE(?, start_date),
    status = COALESCE(?, status) WHERE id = ?
  `).run(name, email, job_title, department, salary, start_date, status, req.params.id);

  res.json({ message: 'Employee updated' });
});

router.delete('/:id', requireHR, (req, res) => {
  const emp = db.prepare('SELECT id, name FROM users WHERE id = ?').get(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  if (emp.id === req.user.id) return res.status(400).json({ error: 'Cannot remove yourself' });

  db.prepare('UPDATE users SET status = ? WHERE id = ?').run('inactive', req.params.id);
  res.json({ message: `${emp.name} has been deactivated` });
});

router.delete('/:id/permanent', requireHR, (req, res) => {
  const emp = db.prepare('SELECT id, name FROM users WHERE id = ?').get(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  if (emp.id === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });

  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ message: `${emp.name} permanently deleted` });
});

router.put('/:id/leave-balance', requireHR, (req, res) => {
  const { leave_type, total_days, year } = req.body;
  db.prepare(`
    INSERT INTO leave_balances (user_id, leave_type, total_days, used_days, year)
    VALUES (?, ?, ?, 0, ?)
    ON CONFLICT(user_id, leave_type, year) DO UPDATE SET total_days = excluded.total_days
  `).run(req.params.id, leave_type, total_days, year || new Date().getFullYear());
  res.json({ message: 'Leave balance updated' });
});

module.exports = router;

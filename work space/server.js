const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'payspace-dev-secret-2024';

app.use(cors({ origin: '*' }));
app.use(express.json());

const db = require('./db');
const employeeRoutes = require('./routes/employees');
const leaveRoutes = require('./routes/leave');
const payslipRoutes = require('./routes/payslips');

function authenticateToken(req, res, next) {
  const auth = req.headers['authorization'];
  const token = auth && auth.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

function requireHR(req, res, next) {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  next();
}

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const bcrypt = require('bcryptjs');
  const user = db.prepare('SELECT * FROM users WHERE email = ? AND status = ?').get(email, 'active');
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, employee_id: user.employee_id, department: user.department, job_title: user.job_title } });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = db.prepare('SELECT id, employee_id, name, email, role, department, job_title, salary, start_date FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

app.use('/api/employees', authenticateToken, (req, res, next) => {
  req.requireHR = requireHR;
  next();
}, employeeRoutes);

app.use('/api/leave', authenticateToken, leaveRoutes);
app.use('/api/payslips', authenticateToken, payslipRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.listen(PORT, () => {
  console.log(`PaySpace API running on http://localhost:${PORT}`);
  console.log('Default HR login: hr@company.com / admin123');
  console.log('Default Employee login: jane@company.com / password123');
});

module.exports = { JWT_SECRET };

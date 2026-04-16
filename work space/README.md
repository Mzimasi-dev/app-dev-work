# PaySpace Clone — Dev Project Portal

Leave management + payslip system for development teams.

## Project structure

```
payspace/
├── backend/
│   ├── server.js          ← Express API entry point
│   ├── db.js              ← SQLite database setup + seed data
│   ├── routes/
│   │   ├── employees.js   ← HR: add / edit / remove staff
│   │   ├── leave.js       ← Leave requests + approvals
│   │   └── payslips.js    ← Payslip generation + history
│   └── package.json
└── frontend/
    ├── index.html         ← Single page app shell
    ├── styles.css         ← All styling
    └── js/
        ├── app.js         ← Auth, routing, shared utils
        ├── employees.js   ← Employee management UI
        ├── leave.js       ← Leave UI
        └── payslips.js    ← Payslip UI
```

## Setup

### 1. Backend

```bash
cd backend
npm install
npm start
```

API runs on http://localhost:3001

### 2. Frontend

Open `frontend/index.html` directly in your browser.  
Or use the VS Code Live Server extension (right-click index.html → Open with Live Server).

---

## Default logins

| Role     | Email                | Password   |
|----------|----------------------|------------|
| HR Admin | hr@company.com       | admin123   |
| Employee | jane@company.com     | password123 |

New employees get temp password: `Welcome@123`

---

## Features

### HR role
- Add employees (generates leave balances automatically)
- Edit employee details (name, salary, department, etc.)
- Deactivate / permanently delete employees
- Adjust leave balances per employee
- Approve or reject leave requests
- Generate monthly payslips (tax + UIF auto-calculated)
- View all payslips across the team
- Delete payslips

### Employee role
- View own leave balances with visual progress bars
- Submit leave requests (weekends excluded automatically)
- Track request status (pending / approved / rejected)
- View own payslips with full breakdown
- Print payslips

---

## API endpoints

### Auth
- `POST /api/auth/login` — login
- `GET  /api/auth/me`    — current user

### Employees (HR only)
- `GET    /api/employees`           — list all
- `GET    /api/employees/:id`       — single employee + leave balances
- `POST   /api/employees`           — add employee
- `PUT    /api/employees/:id`       — update employee
- `DELETE /api/employees/:id`       — deactivate
- `DELETE /api/employees/:id/permanent` — permanent delete
- `PUT    /api/employees/:id/leave-balance` — update leave allocation

### Leave
- `GET  /api/leave/my-balance`          — own balances
- `GET  /api/leave/my-requests`         — own requests
- `POST /api/leave/request`             — submit request
- `GET  /api/leave/all-requests`        — all requests (HR)
- `PUT  /api/leave/requests/:id/approve` — approve (HR)
- `PUT  /api/leave/requests/:id/reject`  — reject (HR)

### Payslips
- `GET    /api/payslips/my-payslips`    — own payslips
- `GET    /api/payslips/my-payslips/:id` — single payslip
- `GET    /api/payslips/all`            — all payslips (HR)
- `POST   /api/payslips/generate`       — generate payslip (HR)
- `PUT    /api/payslips/:id`            — update payslip (HR)
- `DELETE /api/payslips/:id`            — delete payslip (HR)

---

## Tech stack

| Layer    | Tech                        |
|----------|-----------------------------|
| Backend  | Node.js, Express            |
| Database | SQLite (better-sqlite3)     |
| Auth     | JWT + bcryptjs              |
| Frontend | Vanilla HTML/CSS/JS         |

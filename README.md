
# DentaSync 🦷

DentaSync is a modern, multi-tenant SaaS platform designed for dental clinics. It streamlines clinic operations, appointment scheduling, and patient records while providing distinct, role-based dashboards for Super Admins, Clinic Admins, Doctors, and Patients. The platform also integrates Google's Gemini AI to assist with clinical workflows.

## ✨ Features

- **Multi-Tenant SaaS Architecture:** True workspace isolation. When a Clinic Admin signs up, a brand-new clinic (tenant) is automatically provisioned.
- **Role-Based Access Control (RBAC):** 
  - **Super Admin:** SaaS overview, cross-tenant system health, active user metrics, and global clinic management.
  - **Clinic Admin:** Tenant-scoped dashboard, clinic-specific analytics, staff management, and report generation.
  - **Doctors & Patients:** Secure, clinic-specific data access and workflows.
- **AI-Powered Insights:** Integrated with Google Gemini API for intelligent clinical note summarization and data processing.
- **Secure Authentication:** Robust login/signup flow with role-aware redirection.
- **Reporting:** Built-in functionality to generate and print clinic-specific performance reports.

## 🛠️ Tech Stack

- **Frontend:** React.js
- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL
- **AI Integration:** Google Gemini API (`gemini-flash-latest`)

## 🚀 Getting Started

Follow these steps to set up and run DentaSync on your local machine.

### Prerequisites
- [Node.js](https://nodejs.org/) installed
- [PostgreSQL](https://www.postgresql.org/) installed and running locally
- Google Gemini API Key

### 1. Clone the Repository
```bash
git clone [https://github.com/your-username/dentasync.git](https://github.com/your-username/dentasync.git)
cd dentasync

```

### 2. Install Dependencies

Ensure you install dependencies for both the frontend and backend (if they are separated) or at the root level if using a monorepo setup:

```bash
npm install

```

### 3. Database Setup

Make sure your PostgreSQL server is running. Create a database for the project:

```sql
CREATE DATABASE dentasync;

```

### 4. Environment Variables (.env)

Create a `.env` file in your server directory (or root, depending on your structure) and configure the following variables. *Never commit your actual API keys to GitHub!*

```env
# Server Configuration
PORT=4000
NODE_ENV=development

# Database Configuration (PostgreSQL)
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
DB_NAME=dentasync

# Google Gemini AI Configuration
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-flash-latest
GEMINI_TIMEOUT_MS=10000

```

### 5. Run the Application

Start the development servers for both the backend and frontend:

```bash
npm run dev

```

* The backend API will typically run on `http://localhost:4000`
* The frontend React app will run on `http://localhost:5173` (Vite)

## 🔐 Managing Roles & Access

* **Clinic Admins** can self-register via the public `/signup` page, which automatically creates their clinic workspace.
* **Doctors and Patients** must join an existing clinic via the clinic picker during signup, or be invited/created by the Clinic Admin.
* **Super Admin** accounts cannot be created via the public signup page for security reasons. They must be seeded directly into the database.

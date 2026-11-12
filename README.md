# AI StudyMate – AI-Powered Student Learning Platform

> **Tagline:** Learn Smarter. Practice Better. Achieve More.

AI StudyMate is a responsive web application designed for Indian students preparing for competitive examinations (starting with **SSC**, **Railway**, and **Police** exams) in both **English** and **Kannada**.

---

## 🛠️ Technology Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, Lucide React, Axios, React Hook Form, Zod
- **Backend:** Node.js, Express, TypeScript, MongoDB with Mongoose, Zod validation, HttpOnly cookies, bcryptjs
- **Architecture:** Modular Monolith

---

## 🚀 Getting Started (Phase 1)

### Prerequisites
- Node.js (v18+)
- MongoDB running locally on `mongodb://127.0.0.1:27017`

### Installation
```bash
# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### Running in Development
```bash
# Terminal 1 - Backend API (Port 5000)
npm run dev:server

# Terminal 2 - Frontend App (Port 5173)
npm run dev:client
```

### Health Check Endpoint
- URL: `http://localhost:5000/api/health`
- Verifies server status, uptime, memory, environment, and live MongoDB connectivity.

# 🏛️ CivicConnect — Digital Citizen Grievance Platform

A production-ready E-Governance platform for citizens to submit civic complaints,
track resolutions, and connect with government officials — powered by Python (FastAPI),
PostgreSQL, and React.

---

## 📁 Project Structure

```
civicconnect/
├── backend/                  # Python FastAPI backend
│   ├── app/
│   │   ├── api/v1/
│   │   │   ├── endpoints/
│   │   │   │   ├── auth.py       # Register, Login, Refresh
│   │   │   │   ├── complaints.py # CRUD, status, upload
│   │   │   │   └── misc.py       # Depts, Officers, Analytics, AI
│   │   │   └── router.py
│   │   ├── core/
│   │   │   ├── config.py         # Settings / env vars
│   │   │   └── security.py       # JWT, password hashing
│   │   ├── db/
│   │   │   ├── models.py         # SQLAlchemy ORM models
│   │   │   └── session.py        # DB engine & session
│   │   ├── schemas/
│   │   │   └── schemas.py        # Pydantic request/response
│   │   ├── services/
│   │   │   ├── ai_classifier.py  # NLP classification (OpenAI + rule-based)
│   │   │   ├── notifications.py  # In-app notifications
│   │   │   └── ticket.py         # Ticket ID generator
│   │   └── main.py               # FastAPI app entry
│   ├── seed.py                   # Database seeder
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
│
├── frontend/                 # React frontend
│   ├── src/
│   │   ├── context/
│   │   │   └── AuthContext.jsx   # Auth state management
│   │   ├── services/
│   │   │   └── api.js            # All API calls
│   │   ├── App.jsx               # Main app (all pages/components)
│   │   └── main.jsx              # React entry point
│   ├── index.html
│   ├── vite.config.js
│   ├── Dockerfile
│   └── nginx.conf
│
└── docker-compose.yml        # Full stack orchestration
```

---

## 🚀 Quick Start (Local)

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+

---

### 1. Database Setup

```bash
# Create PostgreSQL database
psql -U postgres
CREATE USER civicuser WITH PASSWORD 'civicpass';
CREATE DATABASE civicconnect OWNER civicuser;
\q
```

---

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy and configure .env
cp .env.example .env
# Edit .env — set DATABASE_URL and optionally OPENAI_API_KEY

# Seed the database (creates tables + sample data)
python seed.py

# Start the backend
uvicorn app.main:app --reload --port 8000
```

Backend runs at: http://localhost:8000
API Docs (Swagger): http://localhost:8000/api/docs

---

### 3. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

Frontend runs at: http://localhost:3000

---

## 🐳 Docker (Full Stack)

```bash
# From project root
docker-compose up --build

# Access:
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# Swagger UI: http://localhost:8000/api/docs
```

---

## 🔑 Demo Credentials

| Role    | Email                                  | Password     |
|---------|----------------------------------------|--------------|
| Admin   | admin@civicconnect.gov.in              | password123  |
| Citizen | citizen@civicconnect.gov.in            | password123  |
| Officer | officer.roads@civicconnect.gov.in      | password123  |
| Officer | officer.elec@civicconnect.gov.in       | password123  |
| Officer | officer.water@civicconnect.gov.in      | password123  |

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint                | Description         |
|--------|-------------------------|---------------------|
| POST   | /api/v1/auth/register   | Register new user   |
| POST   | /api/v1/auth/login      | Login               |
| POST   | /api/v1/auth/refresh    | Refresh JWT tokens  |
| GET    | /api/v1/auth/me         | Get current user    |

### Complaints
| Method | Endpoint                              | Description                  |
|--------|---------------------------------------|------------------------------|
| GET    | /api/v1/complaints                    | List complaints (filtered)   |
| POST   | /api/v1/complaints                    | Create new complaint         |
| GET    | /api/v1/complaints/{id}               | Get complaint details        |
| PATCH  | /api/v1/complaints/{id}/status        | Update status (officer/admin)|
| PATCH  | /api/v1/complaints/{id}/assign        | Assign officer (admin)       |
| POST   | /api/v1/complaints/{id}/images        | Upload images                |
| POST   | /api/v1/complaints/{id}/upvote        | Upvote complaint             |
| GET    | /api/v1/complaints/public/all         | Public list (no auth)        |

### Other
| Method | Endpoint                 | Description              |
|--------|--------------------------|--------------------------|
| GET    | /api/v1/departments      | List departments         |
| POST   | /api/v1/departments      | Create department (admin)|
| GET    | /api/v1/officers         | List officers (admin)    |
| POST   | /api/v1/officers         | Create officer (admin)   |
| GET    | /api/v1/analytics        | Dashboard analytics      |
| GET    | /api/v1/notifications    | User notifications       |
| PATCH  | /api/v1/notifications/{id}/read | Mark read          |
| POST   | /api/v1/ai/chat          | AI chatbot               |
| POST   | /api/v1/ai/classify      | Classify complaint text  |

---

## ⚙️ Environment Variables

```env
DATABASE_URL=postgresql://civicuser:civicpass@localhost:5432/civicconnect
SECRET_KEY=your-32-char-secret-key
OPENAI_API_KEY=sk-...    # Optional - enables GPT-powered AI
ALLOWED_ORIGINS=["http://localhost:3000"]
```

---

## 🤖 AI Features

- **Without OPENAI_API_KEY**: Rule-based keyword classification (built-in)
- **With OPENAI_API_KEY**: GPT-3.5-turbo powered classification and chatbot

The AI:
1. Extracts complaint category (Roads, Water, Electricity, etc.)
2. Determines priority (low/medium/high/critical)
3. Routes to the correct department
4. Powers the chat interface for guided complaint filing

---

## 🔐 Security Features

- JWT authentication with refresh tokens
- bcrypt password hashing
- Role-based access control (citizen/officer/admin)
- Status transition validation (prevents invalid status jumps)
- File type validation for uploads
- CORS protection

---

## 📊 Status Flow

```
Submitted → Verified → In Progress → Resolved → Closed
```

Officers can only advance to the next status. Admins can set any status.

---

## 🏗️ Production Deployment

### AWS/GCP/Azure

1. Set up a managed PostgreSQL instance
2. Update `DATABASE_URL` in environment
3. Use a strong `SECRET_KEY` (32+ chars)
4. Set `DEBUG=false`
5. Configure proper `ALLOWED_ORIGINS`
6. Deploy using Docker Compose or Kubernetes
7. Add HTTPS via nginx/load balancer

---

## 📱 User Roles & Capabilities

| Feature                  | Citizen | Officer | Admin |
|--------------------------|---------|---------|-------|
| Submit complaint         | ✅      | ❌      | ✅    |
| View own complaints      | ✅      | ❌      | ✅    |
| View all complaints      | ❌      | ✅      | ✅    |
| Update status            | ❌      | ✅      | ✅    |
| Assign officers          | ❌      | ❌      | ✅    |
| View analytics           | ❌      | ❌      | ✅    |
| Manage departments       | ❌      | ❌      | ✅    |
| Manage officers          | ❌      | ❌      | ✅    |
| AI chatbot               | ✅      | ❌      | ✅    |
| Public map               | ✅      | ✅      | ✅    |

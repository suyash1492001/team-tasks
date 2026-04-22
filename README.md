# TeamTasks — Team Task Management System

A full-stack task management system with real-time updates, role-based access control, and a drag-and-drop Kanban board.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB (Mongoose ODM) |
| Auth | JWT (7-day expiry) + bcrypt |
| Real-time | Socket.io (per-team rooms) |
| Charts | Recharts |
| Drag & Drop | @hello-pangea/dnd |

---

## Architecture Overview

```
team-tasks/
├── backend/                  # Express + Socket.io API
│   └── src/
│       ├── config/           # MongoDB connection
│       ├── controllers/      # Route handlers (auth, tasks, teams, users)
│       ├── middleware/       # JWT authenticate + role authorize guards
│       ├── models/           # Mongoose schemas (User, Team, Task)
│       ├── routes/           # Express routers
│       ├── types/            # Shared TypeScript interfaces
│       └── utils/            # Seed script
└── frontend/                 # Next.js App Router
    ├── app/
    │   ├── login/            # Public auth pages
    │   ├── register/
    │   └── (app)/            # Protected layout + pages
    │       ├── dashboard/    # Stats + charts
    │       ├── tasks/        # Kanban board
    │       ├── teams/        # Team management
    │       └── admin/        # User management (admin only)
    ├── components/           # Sidebar, TaskModal
    ├── hooks/                # useSocket (Socket.io client)
    ├── lib/                  # axios instance, TypeScript types
    └── store/                # Zustand auth store
```

### Key Design Decisions

- **Role-based access**: `authenticate` middleware verifies JWT on every protected route. `authorize('admin')` guards admin-only routes like team creation and user management.
- **Real-time via Socket.io rooms**: Each team has a room (`team:<id>`). When a task is created, updated, or deleted, the server emits to that room. All connected clients update instantly.
- **Optimistic UI on drag**: Status updates on the Kanban board update local state immediately, then sync to the API in the background. On failure, state reverts.
- **Aggregation for dashboard**: MongoDB `$group` aggregations compute task counts per status, priority, and user in a single query each — no N+1 fetches.

---

## Local Setup

### Prerequisites
- Node.js 18+
- MongoDB running locally (`mongod`) OR a MongoDB Atlas connection string

### 1. Clone the repo

```bash
git clone <your-repo-url>
cd team-tasks
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env — set MONGODB_URI and JWT_SECRET
npm run dev
```

The API starts on `http://localhost:5000`.

### 3. Seed the database

```bash
# In a new terminal, from backend/
npx ts-node src/utils/seed.ts
```

This creates:
- **Admin**: admin@example.com / admin123
- **User (Alice)**: alice@example.com / password123
- **User (Bob)**: bob@example.com / password123
- **User (Carol)**: carol@example.com / password123
- 2 teams, 8 sample tasks

### 4. Frontend

```bash
cd ../frontend
npm install
# .env.local is already configured for localhost
npm run dev
```

The app opens at `http://localhost:3000`.

---

## Environment Variables

### backend/.env
```
MONGODB_URI=mongodb://localhost:27017/team-tasks
JWT_SECRET=your_super_secret_key_change_in_production
PORT=5000
FRONTEND_URL=http://localhost:3000
```

### frontend/.env.local
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
```

---

## API Reference

### Auth
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | /api/auth/register | — | Register new user |
| POST | /api/auth/login | — | Login, returns JWT |
| GET | /api/auth/me | ✓ | Get current user |

### Tasks
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | /api/tasks | ✓ | List tasks (filter: teamId, status, assignedTo) |
| GET | /api/tasks/dashboard | ✓ | Aggregated stats for dashboard |
| GET | /api/tasks/:id | ✓ | Get single task |
| POST | /api/tasks | ✓ | Create task |
| PUT | /api/tasks/:id | ✓ | Update task (triggers socket event) |
| DELETE | /api/tasks/:id | Admin | Delete task |

### Teams
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | /api/teams | ✓ | List teams (admins see all, users see own) |
| GET | /api/teams/:id | ✓ | Get team |
| POST | /api/teams | Admin | Create team |
| PUT | /api/teams/:id | Admin | Update team |
| POST | /api/teams/:id/members | Admin | Add member |
| DELETE | /api/teams/:id/members/:userId | Admin | Remove member |
| DELETE | /api/teams/:id | Admin | Delete team |

### Users
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | /api/users | Admin | List all users |
| PUT | /api/users/profile | ✓ | Update own profile |
| PUT | /api/users/:id/role | Admin | Change user role |
| DELETE | /api/users/:id | Admin | Delete user |

---

## Real-time Events (Socket.io)

Clients join team rooms on connect:
```js
socket.emit('join:team', teamId)
```

Server emits these events to the team room:

| Event | Payload | Trigger |
|---|---|---|
| `task:created` | `Task` | New task created in this team |
| `task:updated` | `Task` | Task fields updated |
| `task:statusChanged` | `{ task, oldStatus, newStatus }` | Status specifically changed |
| `task:deleted` | `{ id }` | Task deleted |

---

## Role Permissions

| Action | User | Admin |
|---|---|---|
| View own team tasks | ✓ | ✓ |
| Create tasks | ✓ | ✓ |
| Update tasks | ✓ | ✓ |
| Delete tasks | ✗ | ✓ |
| View own teams | ✓ | ✓ |
| View all teams | ✗ | ✓ |
| Create / delete teams | ✗ | ✓ |
| Add / remove members | ✗ | ✓ |
| View all users | ✗ | ✓ |
| Change user roles | ✗ | ✓ |
| Delete users | ✗ | ✓ |

---

## Deployment

### Backend → Railway
1. Push backend folder to GitHub
2. railway.app → New Project → Deploy from GitHub
3. Add environment variables in Railway dashboard
4. Railway auto-detects Node.js and runs `npm run build && npm start`

### Frontend → Vercel
1. Push frontend folder to GitHub
2. vercel.com → Import Project → select frontend
3. Add `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` pointing to your Railway URL
4. Deploy

---

## Screenshots

| Page | Description |
|---|---|
| `/login` | JWT auth with demo credential shortcuts |
| `/dashboard` | Stats cards + stacked bar chart + recent activity |
| `/tasks` | Drag-and-drop Kanban (Todo / In Progress / Done) |
| `/teams` | Collapsible team cards, add/remove members |
| `/admin` | User table with inline role toggle (admin only) |

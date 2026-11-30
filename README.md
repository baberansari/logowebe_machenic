# FindMachenic Backend

Node.js + Express + Prisma + MySQL API for the FindMachenic platform.

## Setup

```bash
cd backend
npm install
npx prisma db push
npm run prisma:seed
npm run dev
```

API: `http://localhost:4000`  
Health: `GET /health`

### Database

```
DB_NAME=machenicapp
DB_HOST=localhost
DB_USER=root
DB_PASS=
DB_PORT=3306
DATABASE_URL=mysql://root:@localhost:3306/machenicapp
```

### Seed admin

- Email: `admin@findmachenic.com`
- Password: `Admin@123`

### Phase 1 endpoints

| Method | Path | Auth |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | JWT |
| PATCH | `/api/auth/change-password` | JWT |
| PATCH | `/api/users/me` | JWT |
| DELETE | `/api/users/me` | JWT |
| POST | `/api/users/me/avatar` | JWT |
| GET | `/api/users` | Admin |
| GET | `/api/users/:id` | JWT |
| PATCH | `/api/users/:id/status` | Admin |
| DELETE | `/api/users/:id` | Admin |

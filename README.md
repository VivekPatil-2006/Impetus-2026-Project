## Drive URL
https://drive.google.com/drive/folders/1vuk96lLVvFATncyGvP-IP9HpMoYZWKzx?usp=drive_link

# EcoVation Backend (Node.js + Express + Supabase)

Production-ready backend for the EcoVation Waste Management System.

## Features

- JWT authentication with role-based authorization
- Citizen waste reporting with image uploads to Supabase Storage
- Admin assignment workflow for drivers
- Driver collection status updates
- Green Champion verification workflow
- Reward points (green coins)
- Marketplace buy/sell APIs for recyclable products
- Analytics overview APIs for dashboard insights
- Zod-based validation and centralized error handling

## Tech Stack

- Node.js
- Express.js
- Supabase (PostgreSQL + Storage)
- JWT
- Zod

## Folder Structure

backend/
- src/
  - config/
  - modules/
  - controllers/
  - services/
  - repositories/
  - routes/
  - middlewares/
  - utils/
  - validations/
  - app.js
  - server.js
- sql/
  - schema.sql
- .env
- package.json

## Setup

1. Install dependencies

```bash
cd backend
npm install
```

2. Configure environment variables in `.env`

```env
PORT=5000
NODE_ENV=development
JWT_SECRET=change_this_super_secret_key
JWT_EXPIRES_IN=7d
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_STORAGE_BUCKET=waste-reports
```

3. Run SQL schema in Supabase

- Open Supabase SQL Editor
- Execute `sql/schema.sql`

4. Create storage bucket in Supabase

- Bucket name must match `SUPABASE_STORAGE_BUCKET`
- Example: `waste-reports`

5. Start backend

```bash
npm run dev
```

Server runs at `http://localhost:5000`.

## API Base URL

`/api/v1`

## Main API Endpoints

### Auth

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`

### Users

- `GET /api/v1/users/me`
- `GET /api/v1/users` (admin)
- `GET /api/v1/users/drivers` (admin)
- `PATCH /api/v1/users/:id/role` (admin)

### Reports (Citizen)

- `POST /api/v1/reports` (multipart form-data: `image`, `lat`, `lng`, `waste_type`)
- `GET /api/v1/reports/my`
- `GET /api/v1/reports/:id`

### Admin

- `GET /api/v1/admin/reports`
- `POST /api/v1/admin/assign`

Sample body:

```json
{
  "driver_id": "driver-uuid",
  "report_ids": ["report-uuid-1", "report-uuid-2"]
}
```

### Driver

- `GET /api/v1/driver/routes`
- `PATCH /api/v1/driver/collections/:reportId`

Sample body:

```json
{
  "status": "completed"
}
```

### Green Champion

- `PATCH /api/v1/champion/verify/:reportId`

### Rewards

- `GET /api/v1/rewards/my`

### Marketplace

- `GET /api/v1/marketplace`
- `POST /api/v1/marketplace`
- `POST /api/v1/marketplace/:id/buy`

### Analytics

- `GET /api/v1/analytics/overview` (admin)

## Notes

- Backend uses role values: `citizen`, `driver`, `admin`, `kabadiwala`, `green_champion`
- Waste report status flow: `pending -> assigned -> completed -> verified`
- Reward points implemented:
  - Waste report submission: 10 points
  - Verified recycling: 20 points

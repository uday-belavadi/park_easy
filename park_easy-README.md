# ParkEasy (park_easy)

Online parking spot booking system by Uday Belavadi. This is the original full-stack version; a newer live demo is at https://parkeasy-five.vercel.app (repo: parkeasy).

## Features
- User auth, favourites, notifications
- Parking search and booking
- Reviews and ratings
- Admin lot management

## Tech Stack
- Frontend: React, Vite
- Backend: Node.js, Express
- Database: PostgreSQL (SQL schema in `backend/sql/schema.sql`)

## Structure
- `frontend/` — React app
- `backend/` — Express API

## Run Locally
```bash
cd backend && npm install && npm run dev
cd frontend && npm install && npm run dev
```
Create local `.env` files from your own values — never commit `.env`.

## Author
Uday Belavadi — Final-year ISE, SDMCET (2027)

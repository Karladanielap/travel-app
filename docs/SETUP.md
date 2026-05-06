# Setup

## 0. Load npm (if needed)
If npm is not available in your shell:
```bash
source ~/.bashrc
```

## 1. Install dependencies
```bash
npm install
```

## 2. Configure backend env
```bash
cp backend/.env.example backend/.env
```
Default uses SQLite (`backend/dev.db`), so no database server is required.

## 3. Generate Prisma client + migrate DB
```bash
npm --workspace backend run prisma:generate
npm --workspace backend run prisma:migrate -- --name init
```
If schema changed later, rerun migrate with a new name, for example:
```bash
npm --workspace backend run prisma:migrate -- --name traveler_and_categories
```

## 4. Run backend
```bash
npm run dev:backend
```
Backend URL: `http://localhost:4000`

## 5. Run mobile app
In a second terminal:
```bash
npm run dev:mobile
```

## Notes
- Mobile app currently calls `http://localhost:4000` in `mobile/src/services/api.js`.
- On physical device testing, replace this with your machine LAN IP.
- To switch to Postgres later, update `prisma/schema.prisma` datasource and `DATABASE_URL`.

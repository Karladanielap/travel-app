# Share App Publicly (for husband/friends)

This app needs 2 deployments:
1. Backend API (Render)
2. Frontend Web (Vercel)

## A) Deploy Backend on Render

1. Push repo to GitHub.
2. Go to [Render](https://render.com) -> New -> Web Service.
3. Connect repo.
4. Service settings:
- Root Directory: `backend`
- Build Command: `npm install && npm run prisma:generate && npm run prisma:migrate -- --name production_init`
- Start Command: `npm start`
- Environment: `Node`
5. Add env var:
- `DATABASE_URL=file:./dev.db`
6. Deploy and copy backend URL, example:
- `https://travel-app-backend.onrender.com`

## B) Deploy Frontend Web on Vercel

1. Go to [Vercel](https://vercel.com) -> New Project.
2. Import same repo.
3. Framework preset: `Other`.
4. Set project Root Directory to `mobile`.
5. Build settings:
- Build Command: `npx expo export --platform web`
- Output Directory: `dist`
6. Add env var:
- `EXPO_PUBLIC_API_BASE=https://travel-app-backend.onrender.com`
7. Deploy and copy URL.

## C) Share
Send Vercel URL to your husband. He can open it from any phone browser.

## Local Note
If you want local mobile back, set:
`EXPO_PUBLIC_API_BASE=http://localhost:4000`

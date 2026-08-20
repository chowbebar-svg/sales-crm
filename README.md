# ApexFlow Sales CRM

## Stack
- **Frontend:** Next.js (`frontend-master`) → Firebase Hosting
- **Backend:** NestJS SMTP API (`backend`) → Render (`https://backend-okzn.onrender.com`)
- **Data/Auth:** Firebase Auth + Firestore

## Environment
Frontend (`frontend-master/.env.local`):
```
NEXT_PUBLIC_API_URL=https://backend-okzn.onrender.com
```

## Local frontend
```bash
cd frontend-master
npm install
npm run dev
```

## Build for Firebase Hosting
```bash
cd frontend-master
npm run build
cd ..
firebase deploy --only hosting
firebase deploy --only firestore:rules
```

## Backend (Render)
- Start command: `npm run start:prod` (after `npm run build`)
- Root directory: `backend`
- Env: `PORT` (Render sets this)

## Firebase Auth
Add your Hosting domain under Authentication → Settings → Authorized domains.

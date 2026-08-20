# ApexFlow CRM — Firebase setup

## 1. Enable Authentication
Firebase Console → **Authentication** → **Sign-in method** → enable **Email/Password**.

## 2. Deploy rules (recommended)
From this folder (or Firebase CLI project root):

```bash
firebase deploy --only firestore:rules
```

Rules file: `firestore.rules`

## 3. First login
Open the app → if no admin exists, you see **Create Admin Account** (one-time).

## 4. Create employees
Sign in as Admin → **Employee Management** → create employee accounts.

## 5. Data model
- `users/{uid}` — role, SMTP, profile
- `excelUploads/{id}` — immutable Excel history (+ `records` subcollection)
- `workspace/active` — current shared CRM dataset
- `mail/{id}` — outbox with `sentByUid`
- `activityLog/{id}` — audit trail

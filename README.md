# Money-Tracking

SpendSense is a personal finance application built with React, TypeScript, Vite, Firebase Authentication, Cloud Firestore, Recharts, and Lucide. Users create accounts and sign in with a username and password; no phone number or OTP is required. Financial records are stored in Firestore under each Firebase user's ID.

Onboarding and Financial preferences ask only for monthly in-hand salary and monthly savings target. New accounts start with a zero balance; record each salary payment or other money received as an income transaction to increase it.

## Development

```bash
npm install
npm run dev
```

## Production

```bash
npm run build
npm run preview
```

## Firebase setup

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/) and register a Web app.
2. In **Authentication → Sign-in method**, enable **Email/Password**. Add your development and production hostnames under **Authentication → Settings → Authorized domains**. Phone authentication is not used.
3. Create a **Cloud Firestore** database and publish the repository's `firestore.rules`. These rules restrict every user's documents to their own Firebase UID.
4. Copy `.env.example` to `.env.local` and fill in the Web app's API key, Auth domain, project ID, and App ID. These are Firebase client configuration values, not Admin credentials. Never put a Firebase service-account key in this frontend project.
5. Restart the Vite server. Create an account with a username and password, then use those credentials to sign in.

For GitHub Pages builds, add repository **Actions secrets** named `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` using the same Web app configuration values. Firebase Web config is public client configuration; Firestore security rules, not secrecy of these values, enforce data access.

JSON backups can be created and restored from Settings. The app displays Firebase setup instructions until configuration is provided.

# Money-Tracking

SpendSense is a personal finance application built with React, TypeScript, Vite, Firebase Authentication, Cloud Firestore, Recharts, and Lucide. Phone OTP verifies an account once at signup; subsequent sign-ins use the account username and password. Financial records are stored in Firestore under each Firebase user's ID.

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
2. In **Authentication → Sign-in method**, enable **Phone** and **Email/Password**. Phone verification uses Firebase's reCAPTCHA protection; phone auth may require a billing account. Add your development and production hostnames under **Authentication → Settings → Authorized domains**.
3. Create a **Cloud Firestore** database and publish the repository's `firestore.rules`. These rules restrict every user's documents to their own Firebase UID.
4. Copy `.env.example` to `.env.local` and fill in the Web app's API key, Auth domain, project ID, and App ID. These are Firebase client configuration values, not Admin credentials. Never put a Firebase service-account key in this frontend project.
5. Restart the Vite server. Then create an account with a username, password, and phone number in international format. Complete the SMS code once; later logins use username and password.

For GitHub Pages builds, add repository **Actions secrets** named `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` using the same Web app configuration values. Firebase Web config is public client configuration; Firestore security rules, not secrecy of these values, enforce data access.

JSON backups can be created and restored from Settings. The app displays Firebase setup instructions until configuration is provided.

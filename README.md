# Money-Tracking

SpendSense is a personal finance application built with React, TypeScript, Vite, Firebase Authentication, Cloud Firestore, Recharts, and Lucide. Users create accounts and sign in with a username and password; no phone number or OTP is required. Financial records are stored in Firestore under each Firebase user's ID.

Onboarding and Financial preferences ask only for monthly in-hand salary and monthly savings target. New accounts start with a zero balance; record each salary payment or other money received as an income transaction to increase it.

The workspace home page links to the Daily Expense Tracker and a separate Secret Santa employee gift exchange. Secret Santa uses its own Firebase Auth app instance and separate Firestore collections in the same Firebase project.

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

## Secret Santa on the Spark plan

The Spark-compatible version uses Firebase Authentication and dedicated Firestore collections. It does not use Cloud Functions or Firebase Storage: profile pictures are shown as initials, and the assignment draw is run once by a trusted local organizer tool. Firebase Storage and deployed Cloud Functions require the Blaze billing plan, so this version does not enable them.

1. Enable **Email/Password** in Firebase Authentication and publish the additive Secret Santa rules in `firestore.rules` using the Firebase Console. The existing expense-tracker rules remain in place.
2. Register the organizer and participants from the **Secret Santa** tile on the workspace home page. Employee IDs are normalized and used as Firebase Auth login identifiers; passwords are stored only by Firebase Authentication.
3. On the trusted organizer computer, authenticate Google Cloud Application Default Credentials with a Google account that has Firebase Authentication Admin and Firestore access to this project:

   ```bash
   gcloud auth application-default login
   npm --prefix tools/secret-santa-admin install
   ```

4. Grant the first organizer admin access. Replace `YOUR_EXISTING_PROJECT_ID` with the value of `VITE_FIREBASE_PROJECT_ID`, and `EMPLOYEE_ID` with the organizer's actual Employee ID:

   ```bash
   npm --prefix tools/secret-santa-admin run admin -- --project YOUR_EXISTING_PROJECT_ID grant-admin EMPLOYEE_ID
   ```

   The organizer must sign out and back in to refresh the admin claim. The **Admin Dashboard** then shows participant count and draw status.

   An authorized organizer can reset a participant password from the trusted terminal if needed:

   ```bash
   npm --prefix tools/secret-santa-admin run admin -- --project YOUR_EXISTING_PROJECT_ID reset-password ADMIN_EMPLOYEE_ID EMPLOYEE_ID
   ```

   The command verifies the organizer's admin claim, prompts twice without echoing the password, and revokes existing sessions. Never pass passwords as command-line arguments or share them in chat.
5. After registration is complete, generate the draw once from that trusted computer:

   ```bash
   npm --prefix tools/secret-santa-admin run admin -- --project YOUR_EXISTING_PROJECT_ID generate EMPLOYEE_ID
   ```

   The tool verifies the organizer's admin claim, creates a random derangement in one Firestore transaction, and permanently locks the draw. Each participant can read only their own assignment. Registration is closed after the draw.
6. Run the local assignment tests with:

   ```bash
   npm --prefix tools/secret-santa-admin test
   ```

   To run the Firestore security-rule tests, install the Firebase CLI and Java, then run:

   ```bash
   firebase emulators:exec --config tools/secret-santa-admin/firebase.emulator.json --project demo-secret-santa --only firestore "npm --prefix tools/secret-santa-admin run test:rules"
   ```

Never put Firebase Admin credentials in the frontend, GitHub Pages files, or this repository. Do not share organizer credentials or password values. The Firebase Admin tool uses local Application Default Credentials and should only be run on a trusted computer. The Admin Dashboard in the free version reports status; it intentionally does not generate assignments in the browser.

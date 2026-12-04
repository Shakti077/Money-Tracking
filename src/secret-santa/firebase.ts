import { getApps, initializeApp, type FirebaseOptions } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const config: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isSecretSantaConfigured = Object.values(config).every(Boolean)
const appName = 'secret-santa'
const app = isSecretSantaConfigured
  ? (getApps().find(existing => existing.name === appName) ?? initializeApp(config, appName))
  : null

export const santaAuth = app ? getAuth(app) : null
export const santaFirestore = app ? getFirestore(app) : null

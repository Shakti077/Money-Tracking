import { createRoot } from 'react-dom/client'
import { HashRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { HomePage } from './home/HomePage'
import { SecretSantaApp } from './secret-santa/SecretSantaApp'

createRoot(document.getElementById('root')!).render(
  <HashRouter>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/tracker/*" element={<App />} />
      <Route path="/secret-santa/*" element={<SecretSantaApp />} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  </HashRouter>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`))
}

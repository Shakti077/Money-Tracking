import { ArrowUpRight, Gift, ShieldCheck, WalletCards } from 'lucide-react'
import { Link } from 'react-router-dom'
import './HomePage.css'

export function HomePage() {
  return (
    <main className="workspace-home">
      <div className="workspace-glow workspace-glow-green" />
      <div className="workspace-glow workspace-glow-red" />
      <header className="workspace-brand">
        <span className="workspace-brand-mark">S</span>
        <span><b>Spend</b>Sense</span>
      </header>

      <section className="workspace-content">
        <p className="workspace-eyebrow">Your workspace</p>
        <h1>What would you like to open?</h1>
        <p className="workspace-description">Choose an app to continue. Your finance tracker and Secret Santa have separate accounts and data.</p>

        <div className="workspace-apps">
          <Link to="/tracker" className="workspace-app-card tracker-card">
            <span className="workspace-app-icon"><WalletCards size={26} /></span>
            <span className="workspace-app-copy">
              <span className="workspace-app-label">PERSONAL FINANCE</span>
              <strong>Daily Expense Tracker</strong>
              <span>Track your balance, income, expenses, and savings goals.</span>
            </span>
            <span className="workspace-app-open">Open tracker <ArrowUpRight size={17} /></span>
          </Link>

          <Link to="/secret-santa" className="workspace-app-card santa-card">
            <span className="workspace-app-icon"><Gift size={26} /></span>
            <span className="workspace-app-copy">
              <span className="workspace-app-label">TEAM GIFT EXCHANGE</span>
              <strong>Secret Santa</strong>
              <span>Join the exchange, share your wishlist, and find your recipient.</span>
            </span>
            <span className="workspace-app-open">Open Secret Santa <ArrowUpRight size={17} /></span>
          </Link>
        </div>
      </section>

      <footer className="workspace-footer"><ShieldCheck size={15} /> Each app keeps its own sign-in and private data.</footer>
    </main>
  )
}

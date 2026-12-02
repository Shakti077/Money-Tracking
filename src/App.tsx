import { useEffect, useRef, useState } from 'react'
import { type ConfirmationResult, type RecaptchaVerifier, type User } from 'firebase/auth'
import {
  AreaChart, Area, BarChart, Bar, Cell, PieChart, Pie, Tooltip as ChartTooltip,
  XAxis, YAxis, CartesianGrid, ResponsiveContainer,
} from 'recharts'
import {
  LayoutDashboard, ReceiptText, ChartNoAxesCombined, WalletCards, PiggyBank,
  Lightbulb, Settings as SettingsIcon, Plus, Search, ArrowUpRight, ArrowDownRight,
  CalendarDays, X, Trash2, Pencil, Download, Upload, ShieldCheck,
  ChevronRight,   BellRing, LogOut,
} from 'lucide-react'
import { ensureDefaults, saveSettings } from './data'
import { beginPhoneSignup, finishPhoneSignup, loginWithUsername, logout, normalizeUsername, subscribeToAuth } from './auth'
import { isFirebaseConfigured } from './firebase'
import { useUserCollection, useUserSettings, userStore } from './store'
import type { Bill, Budget, Category, SavingsGoal, Settings, Transaction } from './types'
import './App.css'

const nav = [
  ['Dashboard', LayoutDashboard], ['Transactions', ReceiptText], ['Analytics', ChartNoAxesCombined],
  ['Budgets', WalletCards], ['Savings', PiggyBank], ['Insights', Lightbulb], ['Settings', SettingsIcon],
] as const

const money = (value: number, compact = false) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0, notation: compact ? 'compact' : 'standard' }).format(value)

function uid() { return crypto.randomUUID() }
function showError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.'
  window.alert(message)
}
function userLabel(user: User) { return user.displayName || user.phoneNumber || 'Account' }

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!isFirebaseConfigured) return
    try {
      return subscribeToAuth(current => {
        setUser(current)
        setAuthReady(true)
      }, error => {
        setAuthError(error.message)
        setAuthReady(true)
      })
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Firebase authentication could not start.')
      setAuthReady(true)
    }
  }, [])

  useEffect(() => {
    if (user) void ensureDefaults().catch(error => setAuthError(error instanceof Error ? error.message : 'Could not load account data.'))
  }, [user])

  if (!isFirebaseConfigured) return <FirebaseSetup />
  if (!authReady) return <div className="loading"><div className="logo-mark">S</div><span>Checking your account…</span></div>
  if (!user) return <AuthScreen key={authError} error={authError} />
  return <FinanceApp user={user} />
}

function FirebaseSetup() {
  return <div className="onboarding"><section className="onboard-card setup-card">
    <div className="brand large"><span className="brand-mark">S</span><span><b>Spend</b>Sense</span></div>
    <div className="onboard-copy"><p className="eyebrow">One-time project setup</p><h1>Connect Firebase</h1><p>Create a Firebase project so users can securely sign in and access only their own records.</p></div>
    <ol className="setup-steps">
      <li>Create a project at <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Firebase Console</a> and add a Web app.</li>
      <li>In <b>Authentication → Sign-in method</b>, enable <b>Phone</b> and <b>Email/Password</b>. Add your hosting domain to authorized domains.</li>
      <li>Create a <b>Cloud Firestore</b> database. Publish the provided <code>firestore.rules</code> rules.</li>
      <li>Copy <code>.env.example</code> to <code>.env.local</code>, fill in the Web app config values, then restart the app.</li>
    </ol>
    <p className="privacy"><ShieldCheck size={15}/> SMS verification is only for account creation. Firebase may require billing for phone authentication.</p>
  </section></div>
}

function AuthScreen({ error: startupError }: { error: string }) {
  const [mode, setMode] = useState<'login' | 'signup'>('signup')
  const [stage, setStage] = useState<'details' | 'otp'>('details')
  const [username, setUsername] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null)
  const [verifier, setVerifier] = useState<RecaptchaVerifier | null>(null)
  const [error, setError] = useState(startupError)
  const [busy, setBusy] = useState(false)
  const recaptchaRef = useRef<HTMLDivElement>(null)

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next)
    setStage('details')
    setError('')
    setConfirmation(null)
    if (verifier) void verifier.clear()
    setVerifier(null)
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') {
        await loginWithUsername(username, password)
        return
      }
      if (stage === 'details') {
        normalizeUsername(username)
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.')
        if (!recaptchaRef.current) throw new Error('Phone verification could not start. Refresh and try again.')
        const result = await beginPhoneSignup(phone, recaptchaRef.current)
        setConfirmation(result.confirmation)
        setVerifier(result.verifier)
        setStage('otp')
      } else {
        if (!confirmation) throw new Error('Request a new verification code and try again.')
        await finishPhoneSignup(confirmation, otp, username, password)
        if (verifier) await verifier.clear()
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to continue. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="onboarding"><div className="onboard-orb"/><section className="onboard-card auth-card">
    <div className="brand large"><span className="brand-mark">S</span><span><b>Spend</b>Sense</span></div>
    <div className="onboard-copy"><p className="eyebrow">Private financial workspace</p><h1>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1><p>{mode === 'signup' ? 'Verify your mobile once, then sign in with your username and password.' : 'Sign in to see your personal financial data.'}</p></div>
    <div className="auth-toggle"><button className={mode==='signup'?'selected':''} onClick={()=>switchMode('signup')}>Create account</button><button className={mode==='login'?'selected':''} onClick={()=>switchMode('login')}>Sign in</button></div>
    <form onSubmit={submit} className="auth-form">
      <label className="field">Username<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={24} required placeholder="3–24 letters, numbers, . or _"/></label>
      {mode==='signup'&&stage==='details'&&<label className="field">Mobile number<input type="tel" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} required placeholder="+919876543210"/><small className="field-hint">Include + and your country code.</small></label>}
      {mode==='signup'&&stage==='otp'&&<label className="field">SMS verification code<input autoComplete="one-time-code" inputMode="numeric" value={otp} onChange={e=>setOtp(e.target.value)} required minLength={6} maxLength={6} placeholder="6-digit code"/></label>}
      <label className="field">Password<input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} placeholder="At least 8 characters"/></label>
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button className="primary onboard-button" type="submit" disabled={busy}>{busy?'Please wait…':mode==='login'?'Sign in':stage==='otp'?'Verify & create account':'Send verification code'} <ChevronRight size={18}/></button>
    </form>
    {stage==='otp'&&<button className="text-button" onClick={()=>switchMode('signup')} disabled={busy}>Use another number</button>}
    <div ref={recaptchaRef} id="firebase-recaptcha"/>
    <p className="privacy"><ShieldCheck size={15}/> Your financial records are private to your account.</p>
  </section></div>
}

function FinanceApp({ user: _user }: { user: User }) {
  const [page, setPage] = useState('Dashboard')
  const [transactionOpen, setTransactionOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const settingsState = useUserSettings()
  const transactionsState = useUserCollection<Transaction>('transactions')
  const categoriesState = useUserCollection<Category>('categories')
  const budgetsState = useUserCollection<Budget>('budgets')
  const goalsState = useUserCollection<SavingsGoal>('savingsGoals')
  const billsState = useUserCollection<Bill>('bills')
  const settings = settingsState.settings
  const transactions = transactionsState.records
  const categories = categoriesState.records
  const budgets = budgetsState.records
  const goals = goalsState.records
  const bills = billsState.records

  const now = new Date()
  const monthTransactions = transactions.filter(t => {
    const d = new Date(t.date)
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  })
  const monthlyExpenses = monthTransactions.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0)
  const monthlyIncome = monthTransactions.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0)
  const allIncome = transactions.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0)
  const allExpenses = transactions.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0)
  const balance = (settings?.startingBalance ?? 0) + allIncome - allExpenses
  const unpaidBills = bills.filter(b => b.status === 'upcoming').reduce((a, b) => a + b.amount, 0)
  const savingsCommitment = Math.max(0, (settings?.monthlySavingsTarget ?? 0) - goals.reduce((a, g) => a + g.currentAmount, 0))
  const safeToSpend = balance - unpaidBills - (settings?.minimumBalanceReserve ?? 0) - savingsCommitment
  const remainingBudget = Math.max(0, (settings?.monthlyBudget ?? 0) - monthlyExpenses)

  const loadError = settingsState.error ?? transactionsState.error ?? categoriesState.error ?? budgetsState.error ?? goalsState.error ?? billsState.error
  if (settingsState.loading) return <div className="loading"><div className="logo-mark">S</div><span>Loading your account…</span></div>
  if (loadError) return <div className="loading error-screen"><b>Couldn’t load your private account data.</b><span>{loadError.message}</span><button className="secondary" onClick={() => window.location.reload()}>Retry</button></div>
  if (!settings) return <Onboarding onDone={() => undefined} />

  const refreshEditing = (transaction: Transaction) => { setEditing(transaction); setTransactionOpen(true) }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setPage('Dashboard')} aria-label="SpendSense dashboard">
          <span className="brand-mark">S</span><span><b>Spend</b>Sense</span>
        </button>
        <nav>
          {nav.map(([label, Icon]) => (
            <button key={label} className={page === label ? 'nav-item active' : 'nav-item'} onClick={() => setPage(label)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <button className="sidebar-add" onClick={() => { setEditing(null); setTransactionOpen(true) }}><Plus size={18}/> Add transaction</button>
        <button className="logout-button" onClick={() => void logout().catch(showError)}>Sign out · {userLabel(_user)}</button>
      </aside>

      <main className="main">
        <header className="topbar">
          <div><p className="eyebrow">Financial command center</p><h1>{page}</h1></div>
          <div className="top-actions">
            <button className="icon-button" aria-label="Notifications"><BellRing size={18}/></button>
            <button className="primary" onClick={() => { setEditing(null); setTransactionOpen(true) }}><Plus size={18}/> Add Transaction</button>
            <button className="signout-top" onClick={() => void logout().catch(showError)}><LogOut size={16}/> Sign out</button>
          </div>
        </header>

        {page === 'Dashboard' && <Dashboard {...{ balance, monthlyExpenses, monthlyIncome, safeToSpend, settings, transactions, bills, categories, goals, remainingBudget }} />}
        {page === 'Transactions' && <TransactionsPage transactions={transactions} categories={categories} onEdit={refreshEditing} onAdd={() => { setEditing(null); setTransactionOpen(true) }} />}
        {page === 'Analytics' && <Analytics transactions={transactions} categories={categories} />}
        {page === 'Budgets' && <Budgets settings={settings} budgets={budgets} categories={categories} monthlyExpenses={monthlyExpenses} />}
        {page === 'Savings' && <Savings goals={goals} />}
        {page === 'Insights' && <Insights {...{ balance, monthlyExpenses, monthlyIncome, settings, transactions, budgets, bills, safeToSpend }} />}
        {page === 'Settings' && <SettingsPage settings={settings} />}
      </main>

      <nav className="mobile-nav">
        {nav.slice(0, 5).map(([label, Icon]) => (
          <button key={label} className={page === label ? 'active' : ''} onClick={() => setPage(label)}><Icon size={20}/><span>{label}</span></button>
        ))}
      </nav>
      <button className="mobile-fab" onClick={() => { setEditing(null); setTransactionOpen(true) }} aria-label="Add transaction"><Plus/></button>

      {transactionOpen && <TransactionModal transaction={editing} categories={categories} onClose={() => setTransactionOpen(false)} />}
    </div>
  )
}

function Onboarding({ onDone }: { onDone: () => void }) {
  const [balance, setBalance] = useState('')
  const [income, setIncome] = useState('')
  const [target, setTarget] = useState('')
  const [budget, setBudget] = useState('')
  const [currency, setCurrency] = useState('INR')
  const complete = async () => {
    if (!balance || Number(balance) < 0) return
    await saveSettings({ startingBalance: Number(balance), monthlyIncome: Number(income || 0), monthlySavingsTarget: Number(target || 0), monthlyBudget: Number(budget || 0), currency })
    onDone()
  }
  return (
    <div className="onboarding">
      <div className="onboard-orb"/>
      <div className="onboard-card">
        <div className="brand large"><span className="brand-mark">S</span><span><b>Spend</b>Sense</span></div>
        <div className="onboard-copy"><p className="eyebrow">Your financial intelligence system</p><h1>Welcome to SpendSense</h1><p>Let's take control of your financial future.</p></div>
        <form onSubmit={(event) => { event.preventDefault(); void complete() }}>
        <div className="form-grid">
          <label className="field wide">Current available money <span>Required</span><div className="money-input"><b>₹</b><input type="number" value={balance} onChange={e => setBalance(e.target.value)} placeholder="50,000"/></div></label>
          <label className="field">Monthly income <span>Optional</span><input type="number" value={income} onChange={e => setIncome(e.target.value)} placeholder="0"/></label>
          <label className="field">Monthly savings target <span>Optional</span><input type="number" value={target} onChange={e => setTarget(e.target.value)} placeholder="0"/></label>
          <label className="field">Monthly spending budget <span>Optional</span><input type="number" value={budget} onChange={e => setBudget(e.target.value)} placeholder="0"/></label>
          <label className="field">Preferred currency<select value={currency} onChange={e => setCurrency(e.target.value)}><option value="INR">INR ₹</option><option value="USD">USD $</option><option value="EUR">EUR €</option></select></label>
        </div>
        <button type="submit" className="primary onboard-button" disabled={!balance}>Complete setup <ChevronRight size={18}/></button>
        </form>
        <p className="privacy"><ShieldCheck size={15}/> Your data stays private in this browser.</p>
      </div>
    </div>
  )
}

type DashboardProps = {
  balance: number; monthlyExpenses: number; monthlyIncome: number; safeToSpend: number;
  settings: Settings; transactions: Transaction[]; bills: Bill[]; categories: any[]; goals: SavingsGoal[]; remainingBudget: number
}

function Dashboard(p: DashboardProps) {
  const [billOpen,setBillOpen]=useState(false)
  const [billName,setBillName]=useState('')
  const [billAmount,setBillAmount]=useState('')
  const [billDate,setBillDate]=useState(new Date().toISOString().slice(0,10))
  const addBill=async()=>{if(!billName||!billAmount)return;try{await userStore.add('bills',{id:uid(),name:billName,amount:Number(billAmount),dueDate:billDate,recurrence:'once',categoryId:'utilities',status:'upcoming'});setBillOpen(false);setBillName('');setBillAmount('')}catch(error){showError(error)}}
  const budgetUsed = p.settings.monthlyBudget ? (p.monthlyExpenses / p.settings.monthlyBudget) * 100 : 0
  const saved = p.goals.reduce((a, g) => a + g.currentAmount, 0)
  const target = p.settings.monthlySavingsTarget
  const score = Math.round(Math.min(100, (target ? Math.min(saved / target, 1) * 25 : 10) + (p.settings.monthlyBudget ? Math.max(0, 25 - budgetUsed * .25) : 10) + 25 + (p.balance > 0 ? 25 : 0)))
  const expenseCategory = p.transactions.filter(t => t.type === 'expense').reduce<Record<string, number>>((acc, t) => { acc[t.categoryId] = (acc[t.categoryId] ?? 0) + t.amount; return acc }, {})
  const chartData = Object.entries(expenseCategory).map(([categoryId, amount]) => ({ name: p.categories.find(c => c.id === categoryId)?.name ?? 'Other', amount }))
  const trendData = p.transactions.filter(t => t.type === 'expense').slice(-30).map(t => ({ date: t.date.slice(5), amount: t.amount })).reverse()
  return (
    <div className="dashboard-grid">
      <section className="balance-card">
        <div><p>Available balance <button className="info" title="Starting balance + income - expenses">i</button></p><h2>{money(p.balance)}</h2><span>Money currently available</span></div>
        <div className="balance-ring"><div><b>{score}</b><span>Health</span></div></div>
      </section>
      <section className="metric-card"><div className="metric-icon cyan"><ArrowUpRight/></div><p>Monthly spending</p><h3>{money(p.monthlyExpenses)}</h3><span>{money(p.remainingBudget)} remaining</span></section>
      <section className="metric-card"><div className="metric-icon emerald"><ArrowDownRight/></div><p>Monthly income</p><h3>{money(p.monthlyIncome)}</h3><span>This month</span></section>
      <section className="metric-card"><div className="metric-icon violet"><PiggyBank/></div><p>Savings</p><h3>{money(saved)}</h3><span>{target ? `${Math.round((saved / target) * 100)}% of target` : 'Set a savings target'}</span></section>
      <section className="safe-card">
        <div className="safe-head"><div><p>Safe to spend</p><h2>{money(p.safeToSpend)}</h2></div><span className="status">Available now</span></div>
        <div className="safe-line"><span style={{width: `${Math.min(100, p.balance ? (p.safeToSpend / p.balance) * 100 : 0)}%`}}/></div>
        <p className="formula">Balance − unpaid bills − reserve − savings commitment</p>
      </section>
      <section className="panel chart-panel">
        <div className="panel-head"><div><p>Spending flow</p><h3>Expense trend</h3></div><span>Last 30 entries</span></div>
        {trendData.length ? <div className="chart"><ResponsiveContainer><AreaChart data={trendData}><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22d3ee" stopOpacity=".45"/><stop offset="100%" stopColor="#22d3ee" stopOpacity="0"/></linearGradient></defs><CartesianGrid stroke="#ffffff0b" vertical={false}/><XAxis dataKey="date" hide/><YAxis hide/><ChartTooltip formatter={(v) => money(Number(v))} contentStyle={{background:'#111827',border:'1px solid #263244',borderRadius:12}}/><Area type="monotone" dataKey="amount" stroke="#22d3ee" fill="url(#area)" strokeWidth={3}/></AreaChart></ResponsiveContainer></div> : <Empty />}
      </section>
      <section className="panel bills-panel">
        <div className="panel-head"><div><p>Cash flow</p><h3>Upcoming bills</h3></div><button onClick={() => setBillOpen(true)}>Add bill</button></div>
        {p.bills.filter(b => b.status === 'upcoming').slice(0,4).map(b => <div className="bill-row" key={b.id}><div className="bill-icon"><CalendarDays size={16}/></div><div><b>{b.name}</b><span>{new Date(b.dueDate).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</span></div><strong>{money(b.amount)}</strong><button className="mini" onClick={async()=>{if(confirm(`Mark "${b.name}" as paid and record this expense?`)){try{await userStore.add('transactions',{id:uid(),type:'expense',amount:b.amount,categoryId:b.categoryId,description:b.name,date:new Date().toISOString().slice(0,10),paymentMethod:'Bank Transfer',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});await userStore.update('bills',b.id,{status:'paid'})}catch(error){showError(error)}}}}>Pay</button></div>)}
        {!p.bills.some(b=>b.status==='upcoming') && <Empty text="No upcoming bills"/>}
        {billOpen&&<div className="modal-backdrop" onMouseDown={()=>setBillOpen(false)}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><div><p>Plan ahead</p><h2>Add upcoming bill</h2></div><button className="icon-button" onClick={()=>setBillOpen(false)}><X/></button></div><label className="field">Bill name<input value={billName} onChange={e=>setBillName(e.target.value)} placeholder="Electricity"/></label><div className="form-grid"><label className="field">Amount<input type="number" value={billAmount} onChange={e=>setBillAmount(e.target.value)} placeholder="2500"/></label><label className="field">Due date<input type="date" value={billDate} onChange={e=>setBillDate(e.target.value)}/></label></div><div className="modal-actions"><button className="secondary" onClick={()=>setBillOpen(false)}>Cancel</button><button className="primary" onClick={addBill} disabled={!billName||!billAmount}>Add bill</button></div></div></div>}
      </section>
      <section className="panel category-panel">
        <div className="panel-head"><div><p>Breakdown</p><h3>Top categories</h3></div></div>
        {chartData.slice(0,5).map((d,i)=><div className="category-row" key={d.name}><span className={`dot c${i}`} /><b>{d.name}</b><div className="category-bar"><i style={{width:`${Math.max(8,(d.amount/Math.max(...chartData.map(x=>x.amount)))*100)}%`}}/></div><strong>{money(d.amount)}</strong></div>)}
        {!chartData.length && <Empty text="No spending yet"/>}
      </section>
    </div>
  )
}

function Empty({text='Add a transaction to see insights'}:{text?:string}) { return <div className="empty"><div><ReceiptText size={22}/></div><p>{text}</p></div> }

function TransactionsPage({transactions,categories,onEdit,onAdd}:{transactions:Transaction[];categories:any[];onEdit:(t:Transaction)=>void;onAdd:()=>void}) {
  const [search,setSearch]=useState('')
  const [filter,setFilter]=useState('all')
  const filtered=transactions.filter(t=>(filter==='all'||t.type===filter)&&(`${t.description} ${t.merchant??''}`.toLowerCase().includes(search.toLowerCase()))).sort((a,b)=>b.date.localeCompare(a.date))
  return <div className="page-panel"><div className="toolbar"><div className="search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search transactions"/></div><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select><button className="primary" onClick={onAdd}><Plus size={17}/> Add</button></div>
    <div className="transaction-list">{filtered.map(t=>{const c=categories.find(x=>x.id===t.categoryId);return <div className="transaction-row" key={t.id}><div className="category-icon" style={{background:`${c?.color ?? '#64748b'}20`,color:c?.color}}><ReceiptText size={18}/></div><div className="tx-main"><b>{t.description}</b><span>{c?.name??'Other'} · {t.paymentMethod} · {new Date(t.date).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</span></div><strong className={t.type==='income'?'income':'expense'}>{t.type==='income'?'+':'−'}{money(t.amount)}</strong><button className="row-action" onClick={()=>onEdit(t)}><Pencil size={15}/></button><button className="row-action" onClick={()=>void userStore.delete('transactions',t.id).catch(showError)}><Trash2 size={15}/></button></div>})}
    {!filtered.length&&<Empty text="No transactions match your filters"/>}</div>
  </div>
}

function Analytics({transactions,categories}:{transactions:Transaction[];categories:any[]}) {
  const expenseByCategory=Object.values(transactions.filter(t=>t.type==='expense').reduce<Record<string,{name:string;value:number;color:string}>>((acc,t)=>{const c=categories.find(x=>x.id===t.categoryId);const key=c?.name??'Other';acc[key]={name:key,value:(acc[key]?.value??0)+t.amount,color:c?.color??'#64748b'};return acc},{}))
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const comparison=months.map((name,i)=>({name,income:transactions.filter(t=>t.type==='income'&&new Date(t.date).getMonth()===i).reduce((a,t)=>a+t.amount,0),expense:transactions.filter(t=>t.type==='expense'&&new Date(t.date).getMonth()===i).reduce((a,t)=>a+t.amount,0)}))
  const trend=transactions.filter(t=>t.type==='expense').slice(-20).map(t=>({date:t.date.slice(5),amount:t.amount}))
  return <div className="analytics-grid">
    <section className="panel analytics-card"><div className="panel-head"><div><p>Category spending</p><h3>Where your money goes</h3></div></div>{expenseByCategory.length?<div className="donut-wrap"><ResponsiveContainer><PieChart><Pie data={expenseByCategory} dataKey="value" nameKey="name" innerRadius={70} outerRadius={105} paddingAngle={3}>{expenseByCategory.map((d,i)=><Cell key={i} fill={d.color}/>)}</Pie><ChartTooltip formatter={(v)=>money(Number(v))} contentStyle={{background:'#111827',border:'1px solid #263244',borderRadius:12}}/></PieChart></ResponsiveContainer></div>:<Empty/>}</section>
    <section className="panel analytics-card"><div className="panel-head"><div><p>Cash flow</p><h3>Income vs expenses</h3></div></div><div className="wide-chart"><ResponsiveContainer><BarChart data={comparison}><CartesianGrid stroke="#ffffff0b" vertical={false}/><XAxis dataKey="name" stroke="#758096" fontSize={12}/><YAxis hide/><ChartTooltip formatter={(v)=>money(Number(v))} contentStyle={{background:'#111827',border:'1px solid #263244',borderRadius:12}}/><Bar dataKey="income" fill="#34d399" radius={[5,5,0,0]} /><Bar dataKey="expense" fill="#22d3ee" radius={[5,5,0,0]} /></BarChart></ResponsiveContainer></div></section>
    <section className="panel analytics-card full"><div className="panel-head"><div><p>Spending trend</p><h3>Recent expenses</h3></div></div>{trend.length?<div className="wide-chart"><ResponsiveContainer><AreaChart data={trend}><CartesianGrid stroke="#ffffff0b" vertical={false}/><XAxis dataKey="date" stroke="#758096" fontSize={12}/><YAxis hide/><ChartTooltip formatter={(v)=>money(Number(v))} contentStyle={{background:'#111827',border:'1px solid #263244',borderRadius:12}}/><Area type="monotone" dataKey="amount" stroke="#a78bfa" fill="#a78bfa20" strokeWidth={3}/></AreaChart></ResponsiveContainer></div>:<Empty/>}</section>
  </div>
}

function Budgets({settings,budgets,categories,monthlyExpenses}:{settings:Settings;budgets:any[];categories:any[];monthlyExpenses:number}) {
  const [amount,setAmount]=useState(settings.monthlyBudget||0)
  const [categoryId,setCategoryId]=useState('food')
  const [categoryAmount,setCategoryAmount]=useState('')
  const saveOverall=()=>saveSettings({monthlyBudget:Number(amount)})
  const addBudget=async()=>{if(!categoryAmount)return;try{await userStore.add('budgets',{id:uid(),categoryId,amount:Number(categoryAmount),period:'monthly',startDate:new Date().toISOString().slice(0,10)});setCategoryAmount('')}catch(error){showError(error)}}
  const overallUsed=settings.monthlyBudget?monthlyExpenses/settings.monthlyBudget*100:0
  return <div className="budgets-grid">
    <section className="panel budget-form"><div className="panel-head"><div><p>Monthly control</p><h3>Overall budget</h3></div></div><label className="field">Budget amount<input type="number" value={amount} onChange={e=>setAmount(Number(e.target.value))}/></label><button className="primary" onClick={saveOverall}>Save budget</button><div className="budget-meter"><div><span>Spent</span><b>{money(monthlyExpenses)}</b></div><div className="progress"><i style={{width:`${Math.min(overallUsed,100)}%`}}/></div><small>{Math.round(overallUsed)}% used</small></div></section>
    <section className="panel budget-form"><div className="panel-head"><div><p>Category limit</p><h3>Add budget</h3></div></div><label className="field">Category<select value={categoryId} onChange={e=>setCategoryId(e.target.value)}>{categories.filter(c=>c.type==='expense').map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="field">Amount<input type="number" value={categoryAmount} onChange={e=>setCategoryAmount(e.target.value)} placeholder="5000"/></label><button className="primary" onClick={addBudget}>Add category budget</button></section>
    <section className="panel budget-list full"><div className="panel-head"><div><p>Performance</p><h3>Category budgets</h3></div></div>{budgets.map(b=>{const c=categories.find(x=>x.id===b.categoryId);return <div className="budget-row" key={b.id}><div><b>{c?.name??'Category'}</b><span>{money(b.amount)} monthly</span></div><div className="progress"><i style={{width:'35%'}}/></div><button className="row-action" onClick={()=>void userStore.delete('budgets',b.id).catch(showError)}><Trash2 size={15}/></button></div>})}{!budgets.length&&<Empty text="No category budgets set"/>}</section>
  </div>
}

function Savings({goals}:{goals:SavingsGoal[]}) {
  const [open,setOpen]=useState(false)
  const [name,setName]=useState('')
  const [target,setTarget]=useState('')
  const [current,setCurrent]=useState('')
  const [date,setDate]=useState('')
  const add=async()=>{if(!name||!target||!date)return;try{await userStore.add('savingsGoals',{id:uid(),name,targetAmount:Number(target),currentAmount:Number(current||0),targetDate:date,createdAt:new Date().toISOString()});setOpen(false);setName('');setTarget('');setCurrent('');setDate('')}catch(error){showError(error)}}
  return <div><div className="section-actions"><div><p className="eyebrow">Future plans</p><h2>Your savings goals</h2></div><button className="primary" onClick={()=>setOpen(true)}><Plus size={17}/> New goal</button></div><div className="goals-grid">{goals.map(g=>{const pct=g.targetAmount?g.currentAmount/g.targetAmount*100:0;const months=Math.max(1,Math.ceil((new Date(g.targetDate).getTime()-Date.now())/(30*86400000)));const remaining=Math.max(0,g.targetAmount-g.currentAmount);return <section className="goal-card panel" key={g.id}><div className="goal-ring" style={{background:`conic-gradient(#34d399 ${Math.min(pct,100)*3.6}deg,#1b2638 0deg)`}}><div><b>{Math.round(pct)}%</b></div></div><div><h3>{g.name}</h3><p>{money(g.currentAmount)} of {money(g.targetAmount)}</p><span>{money(remaining/months)} / month recommended</span></div><button className="row-action" onClick={()=>void userStore.delete('savingsGoals',g.id).catch(showError)}><Trash2 size={15}/></button></section>})}{!goals.length&&<section className="panel full empty-goals"><Empty text="Create your first savings goal"/></section>}</div>
  {open&&<div className="modal-backdrop" onMouseDown={()=>setOpen(false)}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><div><p>Build your future</p><h2>New savings goal</h2></div><button className="icon-button" onClick={()=>setOpen(false)}><X/></button></div><label className="field">Goal name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Emergency fund"/></label><div className="form-grid"><label className="field">Target amount<input type="number" value={target} onChange={e=>setTarget(e.target.value)} placeholder="100000"/></label><label className="field">Current saved<input type="number" value={current} onChange={e=>setCurrent(e.target.value)} placeholder="0"/></label></div><label className="field">Target date<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><div className="modal-actions"><button className="secondary" onClick={()=>setOpen(false)}>Cancel</button><button className="primary" onClick={add}>Create goal</button></div></div></div>}
  </div>
}

function Insights({monthlyExpenses,monthlyIncome,settings,transactions,safeToSpend}:{balance:number;monthlyExpenses:number;monthlyIncome:number;settings:Settings;transactions:Transaction[];budgets:any[];bills:Bill[];safeToSpend:number}) {
  const [dismissed,setDismissed]=useState<string[]>([])
  const insights=[]
  if(settings.monthlyBudget&&monthlyExpenses/settings.monthlyBudget>=.7) insights.push({id:'budget',tone:'warning',title:`You've used ${Math.round(monthlyExpenses/settings.monthlyBudget*100)}% of your budget`,text:`You have spent ${money(monthlyExpenses)} against a ${money(settings.monthlyBudget)} monthly budget.`,suggestion:'Review your remaining category spending before making non-essential purchases.'})
  if(monthlyIncome>0&&monthlyIncome-monthlyExpenses>0) insights.push({id:'positive',tone:'good',title:'Your monthly cash flow is positive',text:`Income exceeds recorded expenses by ${money(monthlyIncome-monthlyExpenses)} this month.`,suggestion:'Consider routing part of this surplus toward your savings goals.'})
  if(safeToSpend<0) insights.push({id:'safe',tone:'danger',title:'Your remaining balance may be under pressure',text:`Upcoming bills and reserves leave ${money(safeToSpend)} of projected safe-to-spend money.`,suggestion:'Pause discretionary spending until your next income arrives.'})
  const entertainment=transactions.filter(t=>t.type==='expense'&&t.categoryId==='entertainment').reduce((a,t)=>a+t.amount,0)
  if(entertainment>0) insights.push({id:'entertainment',tone:'warning',title:'Entertainment spending is worth a closer look',text:`You have recorded ${money(entertainment)} in entertainment spending.`,suggestion:'Set a category budget or compare this with a typical month.'})
  if(!insights.length) insights.push({id:'start',tone:'good',title:'A steady start',text:'No concerning patterns have been detected from your current records.',suggestion:'Keep logging transactions consistently to unlock better insights.'})
  return <div className="insights-grid">{insights.filter(i=>!dismissed.includes(i.id)).map(i=><section className={`insight-card ${i.tone}`} key={i.id}><div className="insight-icon"><Lightbulb size={20}/></div><div><p>Financial insight</p><h3>{i.title}</h3><span>{i.text}</span><b>Try this: {i.suggestion}</b></div><button className="row-action" onClick={()=>setDismissed(x=>[...x,i.id])}><X size={16}/></button></section>)}</div>
}

function SettingsPage({settings}:{settings:Settings}) {
  const [values,setValues]=useState({...settings})
  const update=(key:keyof Settings,value:any)=>setValues(v=>({...v,[key]:value}))
  const save=()=>saveSettings(values)
  const exportJSON=async()=>{try{const data={settings:[(await userStore.getSettings())??settings],transactions:await userStore.all<Transaction>('transactions'),categories:await userStore.all<Category>('categories'),budgets:await userStore.all<Budget>('budgets'),goals:await userStore.all<SavingsGoal>('savingsGoals'),bills:await userStore.all<Bill>('bills')};download(JSON.stringify(data,null,2),'spendsense-backup.json','application/json')}catch(error){showError(error)}}
  const exportCSV=async()=>{try{const rows=await userStore.all<Transaction>('transactions');const csv=['Date,Type,Description,Category,Payment Method,Amount',...rows.map(t=>[t.date,t.type,`"${t.description.replaceAll('"','""')}"`,t.categoryId,t.paymentMethod,t.amount].join(','))].join('\n');download(csv,'spendsense-transactions.csv','text/csv')}catch(error){showError(error)}}
  const importJSON=async(e:React.ChangeEvent<HTMLInputElement>)=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());await userStore.importBackup(data);window.location.reload()}catch(error){showError(error)}}
  const reset=async()=>{if(confirm('Delete all SpendSense financial records for this account? This cannot be undone.')){try{await Promise.all([userStore.clear('transactions'),userStore.clear('categories'),userStore.clear('budgets'),userStore.clear('savingsGoals'),userStore.clear('bills'),userStore.deleteSettings()]);window.location.reload()}catch(error){showError(error)}}}
  return <div className="settings-grid">
    <section className="panel settings-card"><div className="panel-head"><div><p>Personal finance</p><h3>Financial preferences</h3></div></div><div className="form-grid"><label className="field">Monthly budget<input type="number" value={values.monthlyBudget} onChange={e=>update('monthlyBudget',Number(e.target.value))}/></label><label className="field">Savings target<input type="number" value={values.monthlySavingsTarget} onChange={e=>update('monthlySavingsTarget',Number(e.target.value))}/></label><label className="field">Minimum reserve<input type="number" value={values.minimumBalanceReserve} onChange={e=>update('minimumBalanceReserve',Number(e.target.value))}/></label><label className="field">Currency<select value={values.currency} onChange={e=>update('currency',e.target.value)}><option value="INR">INR ₹</option><option value="USD">USD $</option><option value="EUR">EUR €</option></select></label></div><button className="primary" onClick={save}>Save preferences</button></section>
    <section className="panel settings-card"><div className="panel-head"><div><p>Privacy & data</p><h3>Backup and export</h3></div></div><div className="data-actions"><button onClick={exportCSV}><Download size={17}/> Export transactions CSV</button><button onClick={exportJSON}><Download size={17}/> Download JSON backup</button><label className="import-button"><Upload size={17}/> Restore JSON backup<input type="file" accept=".json,application/json" onChange={importJSON}/></label><button className="danger" onClick={reset}><Trash2 size={17}/> Reset all data</button></div><p className="privacy"><ShieldCheck size={15}/> Your financial data remains in this browser and is never sent to a server.</p></section>
  </div>
}

function download(content:string,name:string,type:string){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}

function TransactionModal({transaction,categories,onClose}:{transaction:Transaction|null;categories:any[];onClose:()=>void}) {
  const [type,setType]=useState<Transaction['type']>(transaction?.type??'expense')
  const [amount,setAmount]=useState(transaction?.amount?.toString()??'')
  const [categoryId,setCategoryId]=useState(transaction?.categoryId??(type==='expense'?'food':'salary'))
  const [description,setDescription]=useState(transaction?.description??'')
  const [date,setDate]=useState(transaction?.date??new Date().toISOString().slice(0,10))
  const [paymentMethod,setPaymentMethod]=useState(transaction?.paymentMethod??'PhonePe')
  const [merchant,setMerchant]=useState(transaction?.merchant??'')
  const [notes,setNotes]=useState(transaction?.notes??'')
  const submit=async()=>{if(!amount||Number(amount)<=0||!description)return;const now=new Date().toISOString();try{await userStore.put('transactions',{id:transaction?.id??uid(),type,amount:Number(amount),categoryId,description,date,paymentMethod,merchant,notes,createdAt:transaction?.createdAt??now,updatedAt:now});onClose()}catch(error){showError(error)}}
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal" onMouseDown={e=>e.stopPropagation()}><div className="modal-head"><div><p>{transaction?'Update record':'Create record'}</p><h2>{transaction?'Edit transaction':'Add transaction'}</h2></div><button className="icon-button" onClick={onClose}><X size={18}/></button></div><div className="type-toggle"><button className={type==='expense'?'active expense':''} onClick={()=>{setType('expense');setCategoryId('food')}}><ArrowUpRight size={16}/> Expense</button><button className={type==='income'?'active income':''} onClick={()=>{setType('income');setCategoryId('salary')}}><ArrowDownRight size={16}/> Income</button></div><label className="field">Amount<div className="money-input"><b>₹</b><input type="number" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0"/></div></label><label className="field">Description<input value={description} onChange={e=>setDescription(e.target.value)} placeholder="What was this for?"/></label><div className="form-grid"><label className="field">Category<select value={categoryId} onChange={e=>setCategoryId(e.target.value)}>{categories.filter(c=>c.type===type).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="field">Date<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label></div><div className="form-grid"><label className="field">Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}>{['PhonePe','Google Pay','Paytm','Cash','Debit Card','Credit Card','Bank Transfer','Other'].map(p=><option key={p}>{p}</option>)}</select></label><label className="field">Merchant / recipient<input value={merchant} onChange={e=>setMerchant(e.target.value)} placeholder="Optional"/></label></div><label className="field">Notes<textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Optional notes"/></label><div className="modal-actions"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" onClick={submit} disabled={!amount||!description}>{transaction?'Save changes':'Add transaction'}</button></div></div></div>
}

export default App

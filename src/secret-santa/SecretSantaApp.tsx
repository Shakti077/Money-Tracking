import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowLeft, ArrowRight, Gift, House, LayoutDashboard, LogOut, Plus, ShieldCheck,
  Snowflake, Trash2, Users, UserRound, Pencil, Check,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { type User } from 'firebase/auth'
import { loginParticipant, logoutParticipant, registerParticipant, subscribeToSantaAuth } from './auth'
import {
  getParticipant, saveParticipantProfile, subscribeToOwnAssignment,
  subscribeToParticipant, subscribeToParticipants, subscribeToPublicSettings,
} from './data'
import { isSecretSantaConfigured } from './firebase'
import type { SantaAssignment, SantaParticipant, SantaPublicSettings } from './types'
import { ParticipantCard } from './components/ParticipantCard'
import { ParticipantProfile } from './components/ParticipantProfile'
import './SecretSanta.css'

type SantaPage = 'Dashboard' | 'Participants' | 'My Profile' | 'My Wishlist' | 'Find My Santa' | 'Admin Dashboard'

const employeePages: { label: SantaPage; icon: typeof Gift }[] = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Participants', icon: Users },
  { label: 'My Profile', icon: UserRound },
  { label: 'My Wishlist', icon: Gift },
  { label: 'Find My Santa', icon: Snowflake },
]

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('')
}

function errorText(error: unknown) {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'auth/invalid-credential') {
    return 'Employee ID or password is incorrect. Check your Secret Santa login; if you forgot the password, ask an organizer to reset it.'
  }
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export function SecretSantaApp() {
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(!isSecretSantaConfigured)
  const [authError, setAuthError] = useState('')
  const registrationPending = useRef(false)

  useEffect(() => {
    if (!isSecretSantaConfigured) return
    let active = true
    let unsubscribe: (() => void) | undefined
    void Promise.resolve().then(() => {
      if (!active) return
      unsubscribe = subscribeToSantaAuth(current => {
        if (registrationPending.current) return
        setUser(current)
        setAuthReady(true)
        setAuthError('')
      }, error => {
        setAuthError(error.message)
        setAuthReady(true)
      })
    }).catch(error => {
      if (!active) return
      setAuthError(errorText(error))
      setAuthReady(true)
    })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  if (!isSecretSantaConfigured) return <SecretSantaSetup />
  if (!authReady) return <div className="santa-loading"><Snowflake className="santa-spin" /> Preparing your exchange…</div>
  if (!user) return (
    <SecretSantaAuth
      error={authError}
      onRegistrationPendingChange={pending => { registrationPending.current = pending }}
      onRegistrationSuccess={registeredUser => {
        registrationPending.current = false
        setUser(registeredUser)
      }}
    />
  )
  return <SecretSantaWorkspace user={user} />
}

function SecretSantaSetup() {
  return (
    <div className="santa-page">
      <header className="santa-top"><Link to="/" className="santa-back"><ArrowLeft size={17} /> Workspace home</Link></header>
      <section className="santa-auth-card">
        <div className="santa-logo"><Gift size={20} /></div>
        <p className="santa-kicker">SETUP NEEDED</p>
        <h1>Connect Secret Santa</h1>
        <p>Use the existing Firebase Web app configuration. Secret Santa uses a separate sign-in session and its own Firestore collections.</p>
        <ul className="santa-setup-list">
          <li>Enable Email/Password sign-in in Firebase Authentication.</li>
          <li>Publish the additive Secret Santa rules from <code>firestore.rules</code>.</li>
          <li>Keep the project on Spark. Profile pictures use initials; assignments are generated with the trusted local admin tool.</li>
        </ul>
        <p className="santa-note"><ShieldCheck size={16} /> No billing, Cloud Functions, or Firebase Storage is used.</p>
      </section>
    </div>
  )
}

function SecretSantaAuth({
  error: startupError,
  onRegistrationPendingChange,
  onRegistrationSuccess,
}: {
  error: string
  onRegistrationPendingChange: (pending: boolean) => void
  onRegistrationSuccess: (user: User) => void
}) {
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [employeeId, setEmployeeId] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState(startupError)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    const registering = mode === 'signup'
    let registeredUser: User | null = null
    if (registering) onRegistrationPendingChange(true)
    try {
      if (registering) {
        registeredUser = await registerParticipant(employeeId, fullName, password, confirmPassword)
      } else {
        await loginParticipant(employeeId, password)
      }
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
      if (registering) {
        onRegistrationPendingChange(false)
        if (registeredUser) onRegistrationSuccess(registeredUser)
      }
    }
  }

  return (
    <div className="santa-page">
      <header className="santa-top"><Link to="/" className="santa-back"><ArrowLeft size={17} /> Workspace home</Link></header>
      <section className="santa-auth-card">
        <div className="santa-logo"><Gift size={20} /></div>
        <p className="santa-kicker">THE TEAM GIFT EXCHANGE</p>
        <h1>{mode === 'signup' ? 'Join Secret Santa' : 'Welcome back'}</h1>
        <p>{mode === 'signup' ? 'Create your employee account to meet the participants and share a wishlist.' : 'Sign in with your Employee ID and password.'}</p>
        <div className="santa-auth-toggle">
          <button className={mode === 'signup' ? 'selected' : ''} onClick={() => { setMode('signup'); setError('') }}>Register</button>
          <button className={mode === 'login' ? 'selected' : ''} onClick={() => { setMode('login'); setError('') }}>Sign in</button>
        </div>
        <form className="santa-form" onSubmit={submit}>
          <label>Employee ID<input value={employeeId} onChange={event => setEmployeeId(event.target.value)} minLength={2} maxLength={32} autoComplete="username" required placeholder="Your employee ID" /></label>
          {mode === 'signup' && <label>Full name<input value={fullName} onChange={event => setFullName(event.target.value)} minLength={2} maxLength={80} autoComplete="name" required placeholder="Your full name" /></label>}
          <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required placeholder="At least 8 characters" /></label>
          {mode === 'signup' && <label>Confirm password<input type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} minLength={8} autoComplete="new-password" required placeholder="Enter your password again" /></label>}
          {error && <p className="santa-error" role="alert">{error}</p>}
          <button className="santa-primary" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></button>
        </form>
        <p className="santa-note"><ShieldCheck size={16} /> Passwords are handled by Firebase Authentication, never stored in participant profiles.</p>
      </section>
    </div>
  )
}

function SecretSantaWorkspace({ user }: { user: User }) {
  const [page, setPage] = useState<SantaPage>('Dashboard')
  const [profileState, setProfileState] = useState<{ uid: string; profile: SantaParticipant | null; ready: boolean }>({
    uid: '',
    profile: null,
    ready: false,
  })
  const [participants, setParticipants] = useState<SantaParticipant[]>([])
  const [publicSettings, setPublicSettings] = useState<SantaPublicSettings | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [selectedParticipant, setSelectedParticipant] = useState<SantaParticipant | null>(null)
  const [error, setError] = useState('')
  const profileReady = profileState.uid === user.uid && profileState.ready
  const profile = profileState.uid === user.uid ? profileState.profile : null

  useEffect(() => {
    let active = true
    void user.getIdTokenResult(true).then(token => {
      if (active) setIsAdmin(token.claims.secretSantaAdmin === true)
    }).catch(reason => {
      if (active) setError(errorText(reason))
    })
    return () => { active = false }
  }, [user])

  useEffect(() => {
    let active = true
    let unsubscribe = () => {}
    void Promise.resolve().then(() => {
      if (!active) return
      const stopProfile = subscribeToParticipant(user.uid, current => {
        setProfileState({ uid: user.uid, profile: current, ready: true })
      }, reason => {
        setError(reason.message)
        setProfileState({ uid: user.uid, profile: null, ready: true })
      })
      const stopParticipants = subscribeToParticipants(setParticipants, reason => setError(reason.message))
      const stopSettings = subscribeToPublicSettings(setPublicSettings, reason => setError(reason.message))
      unsubscribe = () => {
        stopProfile()
        stopParticipants()
        stopSettings()
      }
    }).catch(reason => {
      if (!active) return
      setError(errorText(reason))
      setProfileState({ uid: user.uid, profile: null, ready: true })
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [user])

  if (!profileReady) return <div className="santa-loading"><Snowflake className="santa-spin" /> Loading your exchange…</div>
  if (!profile) {
    return (
      <div className="santa-page">
        <div className="santa-auth-card">
          <p className="santa-kicker">PARTICIPANT PROFILE NOT FOUND</p>
          <h1>We couldn’t load your profile</h1>
          <p>{error || 'Your Secret Santa account has no participant profile. Contact the organizer before creating another account.'}</p>
          <button className="santa-secondary" onClick={() => void logoutParticipant().catch(reason => setError(errorText(reason)))}>Sign out</button>
        </div>
      </div>
    )
  }

  const assignmentGenerated = publicSettings?.assignmentStatus === 'generated'
  const title = page === 'Admin Dashboard' && !isAdmin ? 'Dashboard' : page
  const displayPage = title === 'Admin Dashboard' ? isAdmin : true

  return (
    <div className="santa-shell">
      <aside className="santa-sidebar">
        <Link to="/" className="santa-side-brand"><span className="santa-logo"><Gift size={19} /></span><span>Secret <b>Santa</b></span></Link>
        <Link to="/" className="santa-home-link"><House size={17} /> Workspace home</Link>
        <nav className="santa-nav">
          {employeePages.map(item => {
            const Icon = item.icon
            return <button key={item.label} className={page === item.label ? 'active' : ''} onClick={() => { setPage(item.label); setError('') }}><Icon size={18} /><span>{item.label}</span></button>
          })}
          {isAdmin && <button className={page === 'Admin Dashboard' ? 'active' : ''} onClick={() => { setPage('Admin Dashboard'); setError('') }}><ShieldCheck size={18} /><span>Admin dashboard</span></button>}
        </nav>
        <button className="santa-logout" onClick={() => void logoutParticipant().catch(reason => setError(errorText(reason)))}><LogOut size={17} /> Sign out</button>
      </aside>

      <main className="santa-main">
        <header className="santa-header">
          <div><p className="santa-kicker">SECRET SANTA · TEAM EXCHANGE</p><h1>{title}</h1></div>
          <div className="santa-header-actions">
            {isAdmin && <button className="santa-admin-shortcut" onClick={() => setPage('Admin Dashboard')}><ShieldCheck size={16} /> Admin</button>}
            <Link to="/" className="santa-header-home"><House size={16} /> Home</Link>
            <span className="santa-header-user"><span>{initials(profile.fullName)}</span>{profile.fullName}</span>
          </div>
        </header>

        {error && <p className="santa-error santa-page-error" role="alert">{error}</p>}
        {title === 'Dashboard' && <SantaDashboard profile={profile} participantCount={participants.length} assignmentGenerated={assignmentGenerated} setPage={setPage} />}
        {title === 'Participants' && <ParticipantsPage participants={participants} onOpen={setSelectedParticipant} />}
        {title === 'My Profile' && <ProfileEditor key={JSON.stringify([profile.fullName, profile.wishlist])} profile={profile} />}
        {title === 'My Wishlist' && <ProfileEditor key={JSON.stringify([profile.fullName, profile.wishlist])} profile={profile} showProfile={false} />}
        {title === 'Find My Santa' && <FindMySanta assignmentGenerated={assignmentGenerated} />}
        {displayPage && title === 'Admin Dashboard' && <AdminDashboard participantCount={participants.length} assignmentGenerated={assignmentGenerated} />}
      </main>

      <nav className="santa-mobile-nav">
        {employeePages.slice(0, 5).map(item => {
          const Icon = item.icon
          return <button key={item.label} className={page === item.label ? 'active' : ''} onClick={() => { setPage(item.label); setError('') }}><Icon size={18} /><span>{item.label === 'My Wishlist' ? 'Wishlist' : item.label === 'Find My Santa' ? 'My Santa' : item.label.replace('My ', '')}</span></button>
        })}
      </nav>

      {selectedParticipant && <ParticipantProfile participant={selectedParticipant} onClose={() => setSelectedParticipant(null)} />}
    </div>
  )
}

function SantaDashboard({ profile, participantCount, assignmentGenerated, setPage }: {
  profile: SantaParticipant
  participantCount: number
  assignmentGenerated: boolean
  setPage: (page: SantaPage) => void
}) {
  return (
    <div className="santa-dashboard">
      <section className="santa-welcome-card">
        <div><p className="santa-kicker">A LITTLE HOLIDAY MAGIC</p><h2>Welcome, {profile.fullName.split(/\s+/)[0]}.</h2><p>Your gift exchange is ready. Meet the participants and add a few ideas to your wishlist.</p></div>
        <div className="santa-welcome-art"><Gift size={58} /><Snowflake size={20} /></div>
      </section>
      <div className="santa-stat-grid">
        <button className="santa-stat-card" onClick={() => setPage('Participants')}><span><Users size={18} /></span><small>REGISTERED PARTICIPANTS</small><strong>{participantCount}</strong><em>Explore the team <ArrowRight size={14} /></em></button>
        <button className="santa-stat-card" onClick={() => setPage('Find My Santa')}><span><Gift size={18} /></span><small>ASSIGNMENT STATUS</small><strong>{assignmentGenerated ? 'Ready' : 'Not drawn'}</strong><em>{assignmentGenerated ? 'Find your recipient' : 'Waiting for organizer'}</em></button>
        <button className="santa-stat-card" onClick={() => setPage('My Wishlist')}><span><Snowflake size={18} /></span><small>YOUR WISHLIST</small><strong>{profile.wishlist.length} {profile.wishlist.length === 1 ? 'wish' : 'wishes'}</strong><em>Add or edit gift ideas <ArrowRight size={14} /></em></button>
      </div>
      <section className="santa-panel santa-dashboard-profile">
        <div className="santa-dashboard-avatar">{initials(profile.fullName)}</div>
        <div><p className="santa-kicker">YOUR PARTICIPANT PROFILE</p><h3>{profile.fullName}</h3><span>Employee ID · {profile.employeeId}</span></div>
        <button className="santa-secondary" onClick={() => setPage('My Profile')}>View profile <ArrowRight size={15} /></button>
      </section>
      <section className="santa-dashboard-note"><ShieldCheck size={17} /><span>Your assignment is private. You can only see the person you are giving a gift to.</span></section>
    </div>
  )
}

function ParticipantsPage({ participants, onOpen }: { participants: SantaParticipant[]; onOpen: (participant: SantaParticipant) => void }) {
  if (!participants.length) return <div className="santa-empty"><Users size={28} /><h2>No participants yet</h2><p>Registered coworkers will appear here.</p></div>
  return <section className="santa-participant-grid" aria-label="Registered participants">
    {participants.map(participant => <ParticipantCard key={participant.uid} participant={participant} onOpen={() => onOpen(participant)} />)}
  </section>
}

function ProfileEditor({ profile, showProfile = true }: { profile: SantaParticipant; showProfile?: boolean }) {
  const [name, setName] = useState(profile.fullName)
  const [wishlist, setWishlist] = useState(profile.wishlist)
  const [wishInput, setWishInput] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const addWish = (event: FormEvent) => {
    event.preventDefault()
    const wish = wishInput.trim()
    if (!wish || wish.length > 160) return setError('A wish must be between 1 and 160 characters.')
    if (wishlist.length >= 20) return setError('You can add up to 20 wishes.')
    setWishlist(current => [...current, wish])
    setWishInput('')
    setError('')
  }

  const editWish = (index: number) => {
    setEditingIndex(index)
    setWishInput(wishlist[index])
    setError('')
  }

  const saveWishEdit = (event: FormEvent) => {
    event.preventDefault()
    const wish = wishInput.trim()
    if (!wish || wish.length > 160 || editingIndex === null) return setError('A wish must be between 1 and 160 characters.')
    setWishlist(current => current.map((item, index) => index === editingIndex ? wish : item))
    setEditingIndex(null)
    setWishInput('')
    setError('')
  }

  const save = async () => {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await saveParticipantProfile(profile.uid, name, wishlist)
      setNotice('Your profile and wishlist have been saved.')
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={`santa-profile-layout${showProfile ? '' : ' santa-wishlist-only'}`}>
      {showProfile && <section className="santa-panel santa-profile-card">
          <div className="santa-profile-heading">
            <div className="santa-profile-avatar">{initials(profile.fullName)}</div>
            <div><p className="santa-kicker">MY PROFILE</p><h2>Participant details</h2></div>
          </div>
          <label className="santa-field">Full name<input value={name} onChange={event => setName(event.target.value)} maxLength={80} /></label>
          <label className="santa-field">Employee ID<input value={profile.employeeId} readOnly /></label>
          <p className="santa-muted">Profile pictures are not available on the current free Firebase plan; your initials are shown instead.</p>
        </section>}
      <section className="santa-panel santa-wishlist-card">
        <div className="santa-section-heading"><div><p className="santa-kicker">{showProfile ? 'GIFT IDEAS' : 'MY WISHLIST'}</p><h2>{showProfile ? 'My wishlist' : 'Gift ideas'}</h2></div><span>{wishlist.length}/20</span></div>
        <p className="santa-muted">Add a few ideas to help your Secret Santa find something you’ll love.</p>
        <div className="santa-wishlist-editor">
          {wishlist.map((wish, index) => <div className="santa-wish-row" key={`${index}-${wish}`}>
            {editingIndex === index
              ? <form className="santa-inline-edit" onSubmit={saveWishEdit}><input value={wishInput} onChange={event => setWishInput(event.target.value)} maxLength={160} autoFocus /><button aria-label="Save wish"><Check size={16} /></button></form>
              : <><span className="santa-wish-bullet"><Gift size={15} /></span><span className="santa-wish-text">{wish}</span><button className="santa-icon-button" onClick={() => editWish(index)} aria-label={`Edit ${wish}`}><Pencil size={15} /></button><button className="santa-icon-button santa-delete" onClick={() => setWishlist(current => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Delete ${wish}`}><Trash2 size={15} /></button></>}
          </div>)}
          {!wishlist.length && <div className="santa-empty-wishes"><Gift size={22} /><span>Your wishlist is empty. Add your first gift idea below.</span></div>}
        </div>
        {editingIndex === null && <form className="santa-add-wish" onSubmit={addWish}><input value={wishInput} onChange={event => setWishInput(event.target.value)} maxLength={160} placeholder="Add a gift idea…" /><button className="santa-secondary" type="submit" disabled={wishlist.length >= 20}><Plus size={16} /> Add wish</button></form>}
        {error && <p className="santa-error" role="alert">{error}</p>}
        {notice && <p className="santa-success" role="status">{notice}</p>}
        <button className="santa-primary santa-save-profile" onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save profile and wishlist'} <Check size={16} /></button>
      </section>
    </div>
  )
}

function FindMySanta({ assignmentGenerated }: { assignmentGenerated: boolean }) {
  const [lookup, setLookup] = useState<{
    key: number
    assignment: SantaAssignment | null
    recipient: SantaParticipant | null
    loading: boolean
    error: string
  }>({ key: -1, assignment: null, recipient: null, loading: true, error: '' })
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    let active = true
    const unsubscribe = subscribeToOwnAssignment(current => {
      if (!current) {
        setLookup({ key: reloadToken, assignment: null, recipient: null, loading: false, error: '' })
        return
      }
      setLookup({ key: reloadToken, assignment: current, recipient: null, loading: true, error: '' })
      void getParticipant(current.recipientUid).then(person => {
        if (active) setLookup({ key: reloadToken, assignment: current, recipient: person, loading: false, error: '' })
      }).catch(reason => {
        if (active) setLookup({ key: reloadToken, assignment: current, recipient: null, loading: false, error: errorText(reason) })
      })
    }, reason => {
      setLookup({ key: reloadToken, assignment: null, recipient: null, loading: false, error: reason.message })
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [reloadToken])

  const currentLookup = lookup.key === reloadToken
    ? lookup
    : { key: reloadToken, assignment: null, recipient: null, loading: true, error: '' }
  if (currentLookup.loading) return <div className="santa-empty"><Snowflake className="santa-spin" /><p>Finding your assignment…</p></div>
  if (currentLookup.error) return <div className="santa-empty"><p className="santa-error">{currentLookup.error}</p><button className="santa-secondary" onClick={() => setReloadToken(value => value + 1)}>Try again</button></div>
  if (!assignmentGenerated || !currentLookup.assignment) {
    return <div className="santa-empty santa-assignment-empty"><span><Gift size={30} /></span><p className="santa-kicker">THE DRAW ISN’T READY YET</p><h2>Your Secret Santa is still a secret.</h2><p>The organizer will generate the exchange once registration is complete. Your assignment will appear here.</p></div>
  }
  if (!currentLookup.recipient) return <div className="santa-empty"><p>The assigned participant profile is unavailable. Please contact the organizer.</p></div>
  const recipient = currentLookup.recipient

  return <section className="santa-recipient-card">
    <div className="santa-recipient-heading"><p className="santa-kicker">YOUR GIFT RECIPIENT</p><h2>You’re someone’s Santa!</h2><p>This is the participant you’re giving a gift to. Your own Santa remains secret.</p></div>
    <div className="santa-recipient-avatar">{initials(recipient.fullName)}</div>
    <h3>{recipient.fullName}</h3><p className="santa-muted">Employee ID · {recipient.employeeId}</p>
    <div className="santa-recipient-wishes"><h4><Gift size={17} /> Their wishlist</h4>
      {recipient.wishlist.length
        ? <ul className="santa-wishlist">{recipient.wishlist.map((wish, index) => <li key={`${wish}-${index}`}>{wish}</li>)}</ul>
        : <p className="santa-muted">They haven’t added any wishes yet. Choose a thoughtful surprise!</p>}
    </div>
  </section>
}

function AdminDashboard({ participantCount, assignmentGenerated }: { participantCount: number; assignmentGenerated: boolean }) {
  return (
    <div className="santa-admin-grid">
      <section className="santa-panel santa-admin-stat"><span><Users size={19} /></span><p className="santa-kicker">REGISTERED PARTICIPANTS</p><strong>{participantCount}</strong><small>Active participant profiles</small></section>
      <section className="santa-panel santa-admin-stat"><span><ShieldCheck size={19} /></span><p className="santa-kicker">ASSIGNMENT STATUS</p><strong>{assignmentGenerated ? 'Complete' : 'Not generated'}</strong><small>{assignmentGenerated ? 'The draw is locked and permanent.' : 'Generate once using the trusted local admin tool.'}</small></section>
      <section className="santa-panel santa-admin-instructions">
        <p className="santa-kicker">SPARK PLAN ADMIN TOOL</p><h2>Run the assignment securely</h2>
        <p>The draw is generated by a local Admin SDK script, not by this browser. That keeps privileged credentials and assignment logic off the public website.</p>
        <ol><li>Sign in on a trusted organizer computer with Firebase Admin credentials.</li><li>Grant the organizer role once using the local setup command.</li><li>When registration is complete, run the one-time generation command from the setup guide.</li></ol>
        <p className="santa-note"><ShieldCheck size={16} /> The script refuses to run twice and writes assignments atomically.</p>
      </section>
    </div>
  )
}

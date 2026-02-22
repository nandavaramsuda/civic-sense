import { useState } from 'react'
import { X, Eye, EyeOff, Phone, Mail } from 'lucide-react'
import { authApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import clsx from 'clsx'

interface Props { onClose: () => void }

type Tab = 'otp' | 'google' | 'email'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

export default function LoginModal({ onClose }: Props) {
  const { login } = useAuth()
  const [tab, setTab]         = useState<Tab>('otp')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  // ── Phone OTP state ──
  const [phone, setPhone]         = useState('')
  const [otpStep, setOtpStep]     = useState<'phone' | 'otp'>('phone')
  const [otp, setOtp]             = useState('')
  const [devOtp, setDevOtp]       = useState('')
  const [displayName, setDisplayName] = useState('')

  // ── Email/Password state ──
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login')
  const [form, setForm]           = useState({ display_name: '', email: '', phone: '', password: '' })
  const [showPass, setShowPass]   = useState(false)

  const setField = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const resetError = () => setError('')

  // ── OTP: Step 1 — send OTP ──
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!phone.trim()) return
    setError('')
    setLoading(true)
    try {
      const res = await authApi.sendOtp(phone.trim())
      if (res.dev_otp) setDevOtp(res.dev_otp)
      setOtpStep('otp')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg ?? 'Failed to send OTP')
    } finally {
      setLoading(false)
    }
  }

  // ── OTP: Step 2 — verify OTP ──
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otp.length !== 6) return
    setError('')
    setLoading(true)
    try {
      const res = await authApi.verifyOtp(phone.trim(), otp.trim(), displayName.trim() || undefined)
      login(res.access_token, res.user)
      onClose()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg ?? 'Invalid OTP. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Google login ──
  const handleGoogleLogin = () => {
    if (!GOOGLE_CLIENT_ID) return
    const google = (window as unknown as { google?: { accounts: { id: { initialize: (c: object) => void; prompt: () => void } } } }).google
    if (!google) return
    setError('')
    setLoading(true)
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (response: { credential: string }) => {
        try {
          const res = await authApi.googleLogin(response.credential)
          login(res.access_token, res.user)
          onClose()
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
          setError(msg ?? 'Google login failed')
          setLoading(false)
        }
      },
    })
    google.accounts.id.prompt()
    setLoading(false)
  }

  // ── Email/Password ──
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (emailMode === 'login') {
        const res = await authApi.login(form.email, form.password)
        login(res.access_token, res.user)
        onClose()
      } else {
        const data: { display_name: string; password: string; email?: string; phone_number?: string } = {
          display_name: form.display_name,
          password: form.password,
          email: form.email,
        }
        const res = await authApi.register(data)
        login(res.access_token, res.user)
        onClose()
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg ?? 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'otp',    label: 'Phone OTP', icon: '📱' },
    { key: 'google', label: 'Google',    icon: '🔵' },
    { key: 'email',  label: 'Email',     icon: '✉️'  },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-modal animate-slide-up overflow-hidden">
        {/* Close */}
        <button onClick={onClose} className="absolute top-4 right-4 btn-icon z-10">
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="px-6 pt-6 pb-4">
          <div className="w-12 h-12 bg-primary rounded-2xl flex items-center justify-center mb-3">
            <span className="text-white font-bold text-lg">CS</span>
          </div>
          <h2 className="text-xl font-bold text-label-primary">Welcome to CivicSense</h2>
          <p className="text-sm text-label-tertiary mt-1">Sign in to post, like, and engage</p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-separator mx-6 gap-1">
          {tabs.map(t => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); resetError() }}
              className={clsx(
                'flex-1 py-2.5 text-xs font-medium transition-all border-b-2 -mb-px',
                tab === t.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-label-tertiary hover:text-label-secondary'
              )}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div className="px-6 py-5 space-y-4">

          {/* ── Phone OTP tab ── */}
          {tab === 'otp' && (
            <>
              {otpStep === 'phone' ? (
                <form onSubmit={handleSendOtp} className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-label-secondary mb-1.5 block">Mobile Number</label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-label-tertiary" />
                      <input
                        className="input pl-9"
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        required
                        autoFocus
                      />
                    </div>
                    <p className="text-xs text-label-quaternary mt-1">Include country code (e.g. +91 for India)</p>
                  </div>
                  {error && <p className="text-sm text-danger bg-strike-light border border-strike-border rounded-xl px-3 py-2">{error}</p>}
                  <button type="submit" disabled={loading || !phone.trim()} className="btn-primary btn-lg w-full">
                    {loading
                      ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      : 'Send OTP'
                    }
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3">
                  <div className="p-3 bg-surface-raised rounded-xl flex items-center justify-between">
                    <span className="text-sm text-label-primary font-medium">{phone}</span>
                    <button type="button" onClick={() => { setOtpStep('phone'); setOtp(''); setDevOtp(''); resetError() }} className="text-xs text-primary font-medium">Change</button>
                  </div>

                  {/* Dev mode OTP banner */}
                  {devOtp && (
                    <div className="p-3 bg-political-light border border-political-border rounded-xl">
                      <p className="text-xs font-semibold text-political mb-0.5">🛠 Dev Mode — Your OTP</p>
                      <p className="text-2xl font-bold tracking-[0.3em] text-political">{devOtp}</p>
                      <p className="text-xs text-political/70 mt-0.5">This is only visible in development</p>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-medium text-label-secondary mb-1.5 block">Enter 6-digit OTP</label>
                    <input
                      className="input text-center text-xl font-bold tracking-[0.4em]"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="• • • • • •"
                      value={otp}
                      onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                      required
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-label-secondary mb-1.5 block">Your name <span className="text-label-quaternary">(optional, for new accounts)</span></label>
                    <input
                      className="input"
                      placeholder="Display name"
                      value={displayName}
                      onChange={e => setDisplayName(e.target.value)}
                    />
                  </div>

                  {error && <p className="text-sm text-danger bg-strike-light border border-strike-border rounded-xl px-3 py-2">{error}</p>}

                  <button type="submit" disabled={loading || otp.length !== 6} className="btn-primary btn-lg w-full">
                    {loading
                      ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      : 'Verify & Sign In'
                    }
                  </button>

                  <button type="button" onClick={() => { handleSendOtp({ preventDefault: () => {} } as React.FormEvent) }} className="w-full text-center text-xs text-label-tertiary hover:text-primary">
                    Resend OTP
                  </button>
                </form>
              )}
            </>
          )}

          {/* ── Google tab ── */}
          {tab === 'google' && (
            <div className="space-y-4 py-2">
              {GOOGLE_CLIENT_ID ? (
                <>
                  <p className="text-sm text-label-secondary text-center">
                    Sign in with your Google account — quick and secure.
                  </p>
                  {error && <p className="text-sm text-danger bg-strike-light border border-strike-border rounded-xl px-3 py-2">{error}</p>}
                  <button
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-white border-2 border-separator hover:border-primary/30 rounded-2xl font-medium text-label-primary transition-all hover:shadow-card disabled:opacity-50"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Continue with Google
                  </button>
                </>
              ) : (
                <div className="p-4 bg-surface-raised rounded-2xl text-center space-y-2">
                  <p className="text-2xl">🔧</p>
                  <p className="text-sm font-semibold text-label-primary">Google Login Not Configured</p>
                  <p className="text-xs text-label-tertiary leading-relaxed">
                    Add your Google Client ID to enable this. Takes ~5 minutes in Google Cloud Console.
                  </p>
                  <div className="mt-3 p-2 bg-white rounded-xl text-left">
                    <p className="text-xs font-mono text-label-secondary">
                      # Add to backend/.env<br />
                      GOOGLE_CLIENT_ID=your_client_id<br /><br />
                      # Add to frontend/.env<br />
                      VITE_GOOGLE_CLIENT_ID=your_client_id
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Email/Password tab ── */}
          {tab === 'email' && (
            <div className="space-y-4">
              <div className="flex gap-1 p-1 bg-surface-raised rounded-xl">
                {(['login', 'register'] as const).map(m => (
                  <button
                    key={m}
                    onClick={() => { setEmailMode(m); resetError() }}
                    className={clsx(
                      'flex-1 py-2 rounded-lg text-sm font-medium transition-all',
                      emailMode === m ? 'bg-white shadow-card text-label-primary' : 'text-label-tertiary'
                    )}
                  >
                    {m === 'login' ? 'Sign In' : 'Register'}
                  </button>
                ))}
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {emailMode === 'register' && (
                  <input
                    className="input"
                    placeholder="Display name"
                    value={form.display_name}
                    onChange={setField('display_name')}
                    required
                  />
                )}
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-label-tertiary" />
                  <input
                    className="input pl-9"
                    type="email"
                    placeholder="Email address"
                    value={form.email}
                    onChange={setField('email')}
                    required
                  />
                </div>
                <div className="relative">
                  <input
                    className="input pr-10"
                    type={showPass ? 'text' : 'password'}
                    placeholder="Password"
                    value={form.password}
                    onChange={setField('password')}
                    required
                  />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-label-tertiary">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {error && <p className="text-sm text-danger bg-strike-light border border-strike-border rounded-xl px-3 py-2">{error}</p>}

                <button type="submit" disabled={loading} className="btn-primary btn-lg w-full">
                  {loading
                    ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : emailMode === 'login' ? 'Sign In' : 'Create Account'
                  }
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

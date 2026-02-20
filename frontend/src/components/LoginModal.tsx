import { useState } from 'react'
import { X, Eye, EyeOff, Mail, Phone } from 'lucide-react'
import { authApi } from '../services/api'
import { useAuth } from '../context/AuthContext'

interface Props { onClose: () => void }

export default function LoginModal({ onClose }: Props) {
  const { login } = useAuth()
  const [mode, setMode]         = useState<'login' | 'register'>('login')
  const [authType, setAuthType] = useState<'email' | 'phone'>('email')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  const [form, setForm] = useState({
    display_name: '', email: '', phone: '', password: ''
  })

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'login') {
        const identifier = authType === 'email' ? form.email : form.phone
        const res = await authApi.login(identifier, form.password)
        login(res.access_token, res.user)
        onClose()
      } else {
        const data: Record<string, string> = {
          display_name: form.display_name,
          password: form.password,
        }
        if (authType === 'email') data.email = form.email
        else data.phone_number = form.phone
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

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet */}
      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-modal animate-slide-up p-6">
        {/* Close */}
        <button onClick={onClose} className="absolute top-4 right-4 btn-icon">
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="mb-6">
          <div className="w-12 h-12 bg-primary rounded-2xl flex items-center justify-center mb-3">
            <span className="text-white font-bold text-lg">CS</span>
          </div>
          <h2 className="text-xl font-bold text-label-primary">
            {mode === 'login' ? 'Welcome back' : 'Join CivicSense'}
          </h2>
          <p className="text-sm text-label-tertiary mt-1">
            {mode === 'login'
              ? 'Sign in to your civic account'
              : 'Be your city\'s voice'
            }
          </p>
        </div>

        {/* Auth type toggle */}
        <div className="flex gap-1 p-1 bg-surface-raised rounded-xl mb-4">
          {(['email', 'phone'] as const).map(t => (
            <button
              key={t}
              onClick={() => setAuthType(t)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-all ${
                authType === t
                  ? 'bg-white shadow-card text-label-primary'
                  : 'text-label-tertiary hover:text-label-secondary'
              }`}
            >
              {t === 'email' ? <Mail className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
              {t === 'email' ? 'Email' : 'Phone'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-3">
          {mode === 'register' && (
            <input
              className="input"
              placeholder="Display name"
              value={form.display_name}
              onChange={set('display_name')}
              required
            />
          )}

          {authType === 'email' ? (
            <input
              className="input"
              type="email"
              placeholder="Email address"
              value={form.email}
              onChange={set('email')}
              required
            />
          ) : (
            <input
              className="input"
              type="tel"
              placeholder="Phone number (e.g. +919876543210)"
              value={form.phone}
              onChange={set('phone')}
              required
            />
          )}

          <div className="relative">
            <input
              className="input pr-10"
              type={showPass ? 'text' : 'password'}
              placeholder="Password"
              value={form.password}
              onChange={set('password')}
              required
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-label-tertiary hover:text-label-primary"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <p className="text-sm text-danger bg-strike-light border border-strike-border rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-primary btn-lg w-full mt-1">
            {loading
              ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : mode === 'login' ? 'Sign In' : 'Create Account'
            }
          </button>
        </form>

        <p className="text-center text-sm text-label-tertiary mt-4">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}
            className="text-primary font-medium hover:underline"
          >
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  )
}

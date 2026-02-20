import { useState } from 'react'
import { MapPin, Bell, Search, User, LogOut, ChevronDown, Navigation } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useLocation } from '../context/LocationContext'
import LocationSelector from './LocationSelector'
import LoginModal from './LoginModal'

export default function Header() {
  const { user, isAuthenticated, logout } = useAuth()
  const { activeFeedLabel, gpsLoading, requestGPS } = useLocation()
  const [showLocationSelector, setShowLocationSelector] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-separator">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">

          {/* Logo */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="w-8 h-8 bg-primary rounded-xl flex items-center justify-center">
              <span className="text-white text-sm font-bold">CS</span>
            </div>
            <span className="font-bold text-label-primary text-lg tracking-tight hidden sm:block">
              CivicSense
            </span>
          </div>

          {/* Location pill */}
          <button
            onClick={() => setShowLocationSelector(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-raised hover:bg-surface-sunken
                       rounded-full transition-colors duration-150 min-w-0 flex-1 max-w-xs"
          >
            {gpsLoading ? (
              <span className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin flex-shrink-0" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-primary flex-shrink-0" />
            )}
            <span className="text-sm font-medium text-label-primary truncate">{activeFeedLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 text-label-tertiary flex-shrink-0" />
          </button>

          {/* Right actions */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={requestGPS}
              className="btn-icon"
              title="Re-detect location"
            >
              <Navigation className="w-4 h-4" />
            </button>

            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="w-8 h-8 rounded-full bg-primary flex items-center justify-center
                             text-white text-sm font-semibold hover:bg-primary-dark transition-colors"
                >
                  {user?.display_name?.[0]?.toUpperCase() ?? 'U'}
                </button>
                {showUserMenu && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowUserMenu(false)} />
                    <div className="absolute right-0 top-10 z-20 w-48 bg-white rounded-2xl shadow-card-lg
                                    border border-separator p-1 animate-scale-in">
                      <div className="px-3 py-2 border-b border-separator mb-1">
                        <p className="text-sm font-semibold text-label-primary truncate">{user?.display_name}</p>
                        <p className="text-xs text-label-tertiary truncate">{user?.email ?? user?.phone_number}</p>
                      </div>
                      <button
                        onClick={() => { logout(); setShowUserMenu(false) }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-danger
                                   hover:bg-surface-raised rounded-xl transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button onClick={() => setShowLogin(true)} className="btn-primary btn-sm">
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {showLocationSelector && <LocationSelector onClose={() => setShowLocationSelector(false)} />}
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </>
  )
}

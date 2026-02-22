import { useState, useEffect } from 'react'
import { X, Search, MapPin, Navigation, ChevronRight } from 'lucide-react'
import { locationApi, nominatimApi, type NominatimResult } from '../services/api'
import { useLocation } from '../context/LocationContext'
import type { Location } from '../types'

interface Props { onClose: () => void }

export default function LocationSelector({ onClose }: Props) {
  const {
    hierarchy, states, loadStates,
    setManualLocation, setActiveLevel,
    requestGPS, gpsLoading,
  } = useLocation()

  const [query, setQuery]               = useState('')
  const [nomResults, setNomResults]     = useState<NominatimResult[]>([])
  const [searching, setSearching]       = useState(false)
  const [selecting, setSelecting]       = useState<number | null>(null)
  const [cities, setCities]             = useState<Location[]>([])
  const [loadingCities, setLoadingCities] = useState(false)

  useEffect(() => { loadStates() }, [loadStates])

  // Debounced Nominatim search — covers every city on earth
  useEffect(() => {
    if (!query.trim() || query.length < 2) { setNomResults([]); return }
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await nominatimApi.search(query)
        // Keep only place-type results (cities, towns, villages, etc.)
        setNomResults(res.filter(r => r.address.city || r.address.town || r.address.village || r.address.suburb))
      } catch { /* ignore */ } finally { setSearching(false) }
    }, 350)
    return () => clearTimeout(timer)
  }, [query])

  const loadCitiesForState = async (stateId: string) => {
    setLoadingCities(true)
    try {
      const res = await locationApi.getCities(stateId)
      setCities(res)
    } catch { /* ignore */ } finally { setLoadingCities(false) }
  }

  // User picks a Nominatim result → save to our DB if needed, then select it
  const selectNominatimResult = async (r: NominatimResult, idx: number) => {
    setSelecting(idx)
    try {
      const cityName = r.address.city || r.address.town || r.address.village || r.address.suburb || ''
      const stateName = r.address.state
      const countryName = r.address.country || 'Unknown'
      const loc = await locationApi.createFromNominatim({
        name: cityName || query,
        lat: parseFloat(r.lat),
        lng: parseFloat(r.lon),
        state_name: stateName,
        country_name: countryName,
      })
      setManualLocation(loc)
      setActiveLevel('city')
      onClose()
    } catch { /* ignore */ } finally { setSelecting(null) }
  }

  const selectLocation = (loc: Location) => {
    setManualLocation(loc)
    setActiveLevel(loc.type as 'city' | 'state' | 'area' | 'neighborhood')
    onClose()
  }

  const useGPSLocation = () => {
    setManualLocation(null)
    setActiveLevel('city')
    requestGPS()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-modal animate-slide-up overflow-hidden max-h-[85dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-separator">
          <h3 className="font-semibold text-label-primary">Change Location</h3>
          <button onClick={onClose} className="btn-icon"><X className="w-4 h-4" /></button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-separator">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-label-tertiary" />
            <input
              className="input pl-9"
              placeholder="Search city, area, neighborhood..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              autoFocus
            />
            {searching && (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Nominatim search results — worldwide cities */}
          {nomResults.length > 0 && (
            <div className="p-2">
              <p className="section-title px-2 py-1">Search Results</p>
              {nomResults.map((r, idx) => {
                const cityName = r.address.city || r.address.town || r.address.village || r.address.suburb || ''
                const subtitle = [r.address.state, r.address.country].filter(Boolean).join(' · ')
                return (
                  <button
                    key={r.osm_id}
                    onClick={() => selectNominatimResult(r, idx)}
                    disabled={selecting !== null}
                    className="w-full flex items-center gap-3 p-3 hover:bg-surface-raised rounded-xl transition-colors text-left disabled:opacity-60"
                  >
                    {selecting === idx
                      ? <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin flex-shrink-0" />
                      : <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
                    }
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-label-primary truncate">{cityName || query}</p>
                      <p className="text-xs text-label-tertiary truncate">{subtitle}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* No results message */}
          {query.length >= 2 && !searching && nomResults.length === 0 && (
            <div className="p-4 text-center text-sm text-label-tertiary">No cities found for "{query}"</div>
          )}

          {/* GPS option */}
          {!query && (
            <div className="p-2">
              <button
                onClick={useGPSLocation}
                className="w-full flex items-center gap-3 p-3 hover:bg-primary/5 rounded-xl transition-colors text-left border border-primary/20"
              >
                {gpsLoading
                  ? <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin flex-shrink-0" />
                  : <Navigation className="w-4 h-4 text-primary flex-shrink-0" />
                }
                <div>
                  <p className="text-sm font-medium text-primary">Use My Current Location</p>
                  {hierarchy?.city && (
                    <p className="text-xs text-label-tertiary">Currently: {hierarchy.city.name}</p>
                  )}
                </div>
              </button>
            </div>
          )}

          {/* Browse by state */}
          {!query && (
            <div className="p-2">
              <p className="section-title px-2 py-2">Browse by State</p>
              {states.map(state => (
                <div key={state.id}>
                  <button
                    onClick={() => loadCitiesForState(state.id)}
                    className="w-full flex items-center justify-between p-3 hover:bg-surface-raised rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 bg-surface-sunken rounded-lg flex items-center justify-center text-xs font-bold text-label-secondary">
                        {state.name[0]}
                      </span>
                      <span className="text-sm font-medium text-label-primary">{state.name}</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-label-tertiary" />
                  </button>
                </div>
              ))}
              {loadingCities && (
                <div className="flex justify-center py-3">
                  <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              {cities.length > 0 && (
                <div className="ml-4 mt-1 space-y-1">
                  {cities.map(city => (
                    <button
                      key={city.id}
                      onClick={() => selectLocation(city)}
                      className="w-full flex items-center gap-2 p-2.5 hover:bg-surface-raised rounded-xl transition-colors text-left"
                    >
                      <MapPin className="w-3.5 h-3.5 text-label-tertiary" />
                      <span className="text-sm text-label-secondary">{city.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { locationApi } from '../services/api';
import type { Location, LocationHierarchy, FeedLevel } from '../types';

interface LocationContextType {
  // GPS
  gpsCoords: { lat: number; lng: number } | null;
  gpsLoading: boolean;
  requestGPS: () => void;

  // Resolved hierarchy from GPS
  hierarchy: LocationHierarchy | null;

  // What the user is manually browsing
  activeLevel: FeedLevel;
  setActiveLevel: (level: FeedLevel) => void;

  // Manual location override
  manualLocation: Location | null;
  setManualLocation: (loc: Location | null) => void;

  // Active location for feed queries
  activeFeedLocationId: string | undefined;
  activeFeedLabel: string;

  // All states/cities for picker
  states: Location[];
  loadStates: () => void;
}

const LocationContext = createContext<LocationContextType | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [gpsCoords, setGpsCoords]       = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading]     = useState(false);
  const [hierarchy, setHierarchy]       = useState<LocationHierarchy | null>(null);
  const [activeLevel, setActiveLevel]   = useState<FeedLevel>('city');
  const [manualLocation, setManualLocation] = useState<Location | null>(null);
  const [states, setStates]             = useState<Location[]>([]);

  // IP-based fallback when GPS is unavailable or denied
  const resolveFromIP = useCallback(async () => {
    try {
      const res = await fetch('https://ipapi.co/json/')
      const data = await res.json()
      if (data.latitude && data.longitude) {
        setGpsCoords({ lat: data.latitude, lng: data.longitude })
        try {
          const h = await locationApi.resolveGPS(data.latitude, data.longitude)
          // Only use if we resolved a meaningful hierarchy (city found in our DB)
          if (h.city || h.state) setHierarchy(h)
        } catch { /* ignore */ }
      }
    } catch { /* ignore */ }
  }, []);

  const requestGPS = useCallback(() => {
    if (!navigator.geolocation) {
      // Browser doesn't support GPS — fall back to IP immediately
      setGpsLoading(true);
      resolveFromIP().finally(() => setGpsLoading(false));
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setGpsCoords({ lat, lng });
        try {
          const h = await locationApi.resolveGPS(lat, lng);
          setHierarchy(h);
        } catch { /* ignore */ }
        setGpsLoading(false);
      },
      async () => {
        // GPS denied or failed — fall back to IP geolocation silently
        await resolveFromIP();
        setGpsLoading(false);
      },
      { timeout: 10000 }
    );
  }, [resolveFromIP]);

  // Auto-request GPS on mount
  useEffect(() => { requestGPS(); }, [requestGPS]);

  const loadStates = useCallback(async () => {
    if (states.length > 0) return;
    try {
      const s = await locationApi.getStates();
      setStates(s);
    } catch { /* ignore */ }
  }, [states.length]);

  // Determine which location ID to use for feed queries
  const activeFeedLocationId: string | undefined = (() => {
    if (manualLocation) return manualLocation.id;
    if (!hierarchy) return undefined;
    switch (activeLevel) {
      case 'neighborhood': return hierarchy.neighborhood?.id;
      case 'area':         return hierarchy.area?.id;
      case 'city':         return hierarchy.city?.id;
      case 'state':        return hierarchy.state?.id;
      default:             return undefined;
    }
  })();

  const activeFeedLabel = (() => {
    if (manualLocation) return manualLocation.name;
    if (!hierarchy) return 'All India';
    switch (activeLevel) {
      case 'neighborhood': return hierarchy.neighborhood?.name ?? 'Nearby';
      case 'area':         return hierarchy.area?.name ?? 'Your Area';
      case 'city':         return hierarchy.city?.name ?? 'Your City';
      case 'state':        return hierarchy.state?.name ?? 'Your State';
      default:             return 'All India';
    }
  })();

  return (
    <LocationContext.Provider value={{
      gpsCoords, gpsLoading, requestGPS,
      hierarchy,
      activeLevel, setActiveLevel,
      manualLocation, setManualLocation,
      activeFeedLocationId, activeFeedLabel,
      states, loadStates,
    }}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocation must be used within LocationProvider');
  return ctx;
}

import { MapPin, Map, Building2, Landmark } from 'lucide-react'
import { useLocation } from '../context/LocationContext'
import type { FeedLevel } from '../types'
import clsx from 'clsx'

const LEVELS: { key: FeedLevel; label: string; icon: React.ReactNode; desc: string }[] = [
  { key: 'neighborhood', label: 'Nearby',  icon: <MapPin className="w-3.5 h-3.5" />,    desc: 'Your street' },
  { key: 'area',         label: 'Area',    icon: <Map className="w-3.5 h-3.5" />,        desc: 'Your locality' },
  { key: 'city',         label: 'City',    icon: <Building2 className="w-3.5 h-3.5" />,  desc: 'Whole city' },
  { key: 'state',        label: 'State',   icon: <Landmark className="w-3.5 h-3.5" />,   desc: 'Whole state' },
]

interface Props {
  sort: 'latest' | 'trending'
  onSortChange: (s: 'latest' | 'trending') => void
}

export default function FeedTabs({ sort, onSortChange }: Props) {
  const { activeLevel, setActiveLevel, hierarchy, manualLocation } = useLocation()

  return (
    <div className="space-y-3">
      {/* Location hierarchy tabs */}
      {!manualLocation && (
        <div className="flex gap-1 p-1 bg-white rounded-2xl shadow-card overflow-x-auto no-scrollbar">
          {LEVELS.map(level => {
            const loc = hierarchy?.[level.key as keyof typeof hierarchy]
            const isAvailable = !!loc || level.key === 'city' || level.key === 'state'
            const isActive = activeLevel === level.key

            return (
              <button
                key={level.key}
                onClick={() => isAvailable && setActiveLevel(level.key)}
                disabled={!isAvailable}
                className={clsx(
                  'flex-1 flex flex-col items-center gap-0.5 py-2 px-2 rounded-xl text-xs font-medium transition-all min-w-[60px]',
                  isActive
                    ? 'bg-primary text-white shadow-sm'
                    : isAvailable
                      ? 'text-label-tertiary hover:text-label-primary hover:bg-surface-raised'
                      : 'text-label-quaternary cursor-not-allowed opacity-50'
                )}
              >
                <span className="flex items-center gap-1">
                  {level.icon}
                  {level.label}
                </span>
                <span className={clsx('text-[10px] truncate max-w-full', isActive ? 'text-white/80' : 'text-label-quaternary')}>
                  {loc?.name ?? level.desc}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {manualLocation && (
        <div className="flex items-center gap-2 px-1">
          <MapPin className="w-3.5 h-3.5 text-primary" />
          <span className="text-sm font-medium text-label-primary">{manualLocation.name}</span>
          <span className="text-xs text-label-tertiary capitalize">({manualLocation.type})</span>
        </div>
      )}

      {/* Sort buttons */}
      <div className="flex gap-2">
        {(['latest', 'trending'] as const).map(s => (
          <button
            key={s}
            onClick={() => onSortChange(s)}
            className={clsx(
              'px-4 py-1.5 rounded-full text-sm font-medium transition-all',
              sort === s
                ? 'bg-label-primary text-white'
                : 'bg-white text-label-secondary hover:bg-surface-sunken shadow-card'
            )}
          >
            {s === 'latest' ? '🕐 Latest' : '🔥 Trending'}
          </button>
        ))}
      </div>
    </div>
  )
}

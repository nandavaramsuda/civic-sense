import { useState, useEffect, useCallback, useRef } from 'react'
import { Plus, RefreshCw, Ghost, Filter } from 'lucide-react'
import { feedApi } from '../services/api'
import { useLocation } from '../context/LocationContext'
import { useAuth } from '../context/AuthContext'
import Header from '../components/Header'
import PostCard from '../components/PostCard'
import FeedTabs from '../components/FeedTabs'
import CreatePostModal from '../components/CreatePostModal'
import LoginModal from '../components/LoginModal'
import type { Post, PostType } from '../types'
import { POST_TYPE_META } from '../types'
import clsx from 'clsx'

const POST_TYPE_FILTERS: { value: PostType | 'all'; label: string }[] = [
  { value: 'all',            label: 'All' },
  { value: 'digital_strike', label: '⚡ Strikes' },
  { value: 'civic_issue',    label: '🏗️ Issues' },
  { value: 'event',          label: '📅 Events' },
  { value: 'political_event',label: '🗳️ Political' },
  { value: 'general',        label: '💬 General' },
]

export default function Home() {
  const { isAuthenticated }  = useAuth()
  const { activeFeedLocationId, activeFeedLabel, gpsCoords, activeLevel, manualLocation } = useLocation()

  const [posts, setPosts]           = useState<Post[]>([])
  const [loading, setLoading]       = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [page, setPage]             = useState(1)
  const [hasMore, setHasMore]       = useState(false)
  const [total, setTotal]           = useState(0)
  const [sort, setSort]             = useState<'latest' | 'trending'>('latest')
  const [typeFilter, setTypeFilter] = useState<PostType | 'all'>('all')
  const [showCreate, setShowCreate] = useState(false)
  const [showLogin, setShowLogin]   = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const loaderRef = useRef<HTMLDivElement>(null)

  const loadPosts = useCallback(async (pageNum = 1, replace = true) => {
    if (replace) setLoading(true)
    else setLoadingMore(true)

    try {
      let data

      // Use GPS nearby feed when on neighborhood/area level and have GPS
      if (!manualLocation && activeLevel === 'neighborhood' && gpsCoords) {
        data = await feedApi.getNearby(gpsCoords.lat, gpsCoords.lng, sort, pageNum)
      } else {
        data = await feedApi.get({
          location_id: activeFeedLocationId,
          post_type: typeFilter !== 'all' ? typeFilter : undefined,
          sort,
          page: pageNum,
          page_size: 20,
        })
      }

      if (replace) {
        setPosts(data.posts)
      } else {
        setPosts(prev => [...prev, ...data.posts])
      }
      setHasMore(data.has_more)
      setTotal(data.total)
      setPage(pageNum)
    } catch { /* ignore */ } finally {
      setLoading(false)
      setLoadingMore(false)
      setRefreshing(false)
    }
  }, [activeFeedLocationId, sort, typeFilter, gpsCoords, activeLevel, manualLocation])

  // Reload when location/sort/filter changes
  useEffect(() => {
    setPage(1)
    loadPosts(1, true)
  }, [loadPosts])

  // Infinite scroll
  useEffect(() => {
    if (!loaderRef.current) return
    const observer = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting && hasMore && !loadingMore) loadPosts(page + 1, false) },
      { threshold: 0.1 }
    )
    observer.observe(loaderRef.current)
    return () => observer.disconnect()
  }, [hasMore, loadingMore, page, loadPosts])

  const handleRefresh = () => {
    setRefreshing(true)
    loadPosts(1, true)
  }

  const handleCreateClick = () => {
    if (!isAuthenticated) { setShowLogin(true); return }
    setShowCreate(true)
  }

  const updatePost = (updated: Post) =>
    setPosts(prev => prev.map(p => p.id === updated.id ? updated : p))

  return (
    <div className="min-h-dvh bg-surface-raised">
      <Header />

      <main className="max-w-2xl mx-auto px-4 py-4 space-y-4 pb-24">

        {/* Feed tabs + sort */}
        <FeedTabs sort={sort} onSortChange={s => { setSort(s); setPage(1) }} />

        {/* Post type filter chips */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {POST_TYPE_FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setTypeFilter(f.value as PostType | 'all')}
              className={clsx(
                'flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all',
                typeFilter === f.value
                  ? 'bg-label-primary text-white'
                  : 'bg-white text-label-secondary shadow-card hover:bg-surface-sunken'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Feed header */}
        <div className="flex items-center justify-between px-1">
          <div>
            <h1 className="text-lg font-bold text-label-primary">{activeFeedLabel}</h1>
            {!loading && (
              <p className="text-xs text-label-tertiary">{total} post{total !== 1 ? 's' : ''}</p>
            )}
          </div>
          <button
            onClick={handleRefresh}
            className="btn-icon"
            title="Refresh"
          >
            <RefreshCw className={clsx('w-4 h-4', refreshing && 'animate-spin')} />
          </button>
        </div>

        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card overflow-hidden animate-pulse">
                <div className="h-1 bg-surface-sunken" />
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-surface-sunken rounded-full" />
                    <div className="space-y-1.5">
                      <div className="w-24 h-3 bg-surface-sunken rounded" />
                      <div className="w-16 h-2 bg-surface-sunken rounded" />
                    </div>
                  </div>
                  <div className="w-3/4 h-4 bg-surface-sunken rounded" />
                  <div className="space-y-2">
                    <div className="w-full h-3 bg-surface-sunken rounded" />
                    <div className="w-5/6 h-3 bg-surface-sunken rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Posts */}
        {!loading && (
          <>
            {posts.length === 0 ? (
              <div className="card p-12 text-center space-y-3">
                <div className="w-16 h-16 bg-surface-raised rounded-full flex items-center justify-center mx-auto">
                  <Ghost className="w-8 h-8 text-label-quaternary" />
                </div>
                <h3 className="font-semibold text-label-primary">Nothing here yet</h3>
                <p className="text-sm text-label-tertiary">
                  Be the first to post something about {activeFeedLabel}
                </p>
                <button onClick={handleCreateClick} className="btn-primary mx-auto">
                  Create a Post
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {posts.map(post => (
                  <PostCard key={post.id} post={post} onUpdate={updatePost} />
                ))}
              </div>
            )}

            {/* Infinite scroll loader */}
            <div ref={loaderRef} className="py-2 flex justify-center">
              {loadingMore && (
                <span className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              )}
            </div>
          </>
        )}
      </main>

      {/* FAB */}
      <button
        onClick={handleCreateClick}
        className="fixed bottom-6 right-6 w-14 h-14 bg-primary hover:bg-primary-dark text-white rounded-2xl
                   shadow-card-lg flex items-center justify-center transition-all duration-200
                   active:scale-95 hover:scale-105 z-30"
        title="Create Post"
      >
        <Plus className="w-6 h-6" />
      </button>

      {showCreate && (
        <CreatePostModal
          onClose={() => setShowCreate(false)}
          onCreated={() => { loadPosts(1, true); setShowCreate(false) }}
        />
      )}
      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </div>
  )
}

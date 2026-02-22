import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MessageCircle, Heart, Share2, Sparkles, MapPin } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { postsApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import PollWidget from './PollWidget'
import type { Post, Poll } from '../types'
import { POST_TYPE_META } from '../types'
import clsx from 'clsx'

interface Props {
  post: Post
  onUpdate: (p: Post) => void
}

function MediaGrid({ urls }: { urls: string[] }) {
  const [lightbox, setLightbox] = useState<string | null>(null)
  if (!urls.length) return null

  const isVideo = (url: string) => /\.(mp4|mov|webm)$/i.test(url)

  const gridClass =
    urls.length === 1 ? 'grid-cols-1' :
    urls.length === 2 ? 'grid-cols-2' :
    'grid-cols-2'

  return (
    <>
      <div className={clsx('grid gap-0.5 rounded-2xl overflow-hidden mt-3', gridClass)}>
        {urls.slice(0, 4).map((url, i) => (
          <div
            key={i}
            className={clsx(
              'relative bg-surface-sunken overflow-hidden cursor-pointer group',
              urls.length === 3 && i === 0 ? 'row-span-2' : '',
              urls.length === 1 ? 'aspect-video' : 'aspect-square'
            )}
            onClick={e => { e.stopPropagation(); if (!isVideo(url)) setLightbox(url) }}
          >
            {isVideo(url) ? (
              <video src={url} className="w-full h-full object-cover" controls preload="metadata" />
            ) : (
              <>
                <img src={url} alt="" className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105" />
                {urls.length > 4 && i === 3 && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <span className="text-white text-2xl font-bold">+{urls.length - 4}</span>
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      {lightbox && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" className="max-w-full max-h-full object-contain rounded-xl" />
        </div>
      )}
    </>
  )
}

export default function PostCard({ post, onUpdate }: Props) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const meta = POST_TYPE_META[post.post_type]

  const [liking,  setLiking]  = useState(false)
  const [showSum, setShowSum] = useState(false)
  const [sumText, setSumText] = useState(post.ai_summary || '')
  const [sumLoad, setSumLoad] = useState(false)
  const [copied,  setCopied]  = useState(false)

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!isAuthenticated || liking) return
    setLiking(true)
    try {
      const res = await postsApi.like(post.id)
      onUpdate({ ...post, is_liked: res.liked, like_count: res.like_count })
    } catch { /* ignore */ } finally { setLiking(false) }
  }

  const handleSummary = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (sumText) { setShowSum(s => !s); return }
    setSumLoad(true)
    try {
      const res = await postsApi.getSummary(post.id)
      setSumText(res.summary)
      setShowSum(true)
    } catch { /* ignore */ } finally { setSumLoad(false) }
  }

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation()
    await navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const authorInitial = post.is_anonymous ? '?' : (post.author?.display_name?.[0]?.toUpperCase() ?? '?')
  const authorName    = post.is_anonymous ? 'Anonymous' : (post.author?.display_name ?? 'Unknown')

  return (
    <article
      className="flex gap-3 px-4 py-3 border-b border-separator hover:bg-surface-raised/60 cursor-pointer transition-colors"
      onClick={() => navigate(`/post/${post.id}`)}
    >
      {/* Avatar */}
      <div className="flex-shrink-0 pt-0.5">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm ring-2 ring-white"
          style={{ backgroundColor: meta.color }}
        >
          {authorInitial}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">

        {/* Header row */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-[15px] text-label-primary leading-tight">{authorName}</span>
          <span
            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full"
            style={{ color: meta.color, backgroundColor: `${meta.color}18` }}
          >
            {meta.icon} {meta.label}
          </span>
          {post.location && (
            <span className="flex items-center gap-0.5 text-[11px] text-label-quaternary">
              <MapPin className="w-2.5 h-2.5" />{post.location.name}
            </span>
          )}
          <span className="ml-auto text-[12px] text-label-quaternary flex-shrink-0">
            {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
          </span>
        </div>

        {/* Title */}
        <p className="font-semibold text-[15px] text-label-primary leading-snug mt-0.5">{post.title}</p>

        {/* Body */}
        <p className="text-[14px] text-label-secondary leading-relaxed mt-1 line-clamp-4">{post.content}</p>

        {/* Media grid */}
        <MediaGrid urls={post.media_urls || []} />

        {/* Poll */}
        {post.poll && (
          <div className="mt-3" onClick={e => e.stopPropagation()}>
            <PollWidget
              poll={post.poll}
              postId={post.id}
              onVoted={(updated: Poll) => onUpdate({ ...post, poll: updated })}
            />
          </div>
        )}

        {/* Tags */}
        {post.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {post.tags.map(t => (
              <span key={t} className="text-[12px] text-primary font-medium hover:underline">#{t}</span>
            ))}
          </div>
        )}

        {/* AI Summary */}
        {showSum && sumText && (
          <div className="mt-2 p-2.5 bg-political-light border border-political-border rounded-xl" onClick={e => e.stopPropagation()}>
            <p className="text-[11px] font-semibold text-political mb-1">✨ AI Summary</p>
            <p className="text-[13px] text-label-secondary leading-relaxed">{sumText}</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-0 mt-2.5 -ml-1.5" onClick={e => e.stopPropagation()}>
          <button
            onClick={() => navigate(`/post/${post.id}`)}
            className="flex items-center gap-1.5 px-1.5 py-1 rounded-full text-label-quaternary hover:text-primary hover:bg-primary/10 transition-colors"
          >
            <MessageCircle className="w-[18px] h-[18px]" />
            {post.comment_count > 0 && <span className="text-xs">{post.comment_count}</span>}
          </button>

          <button
            onClick={handleLike}
            className={clsx(
              'flex items-center gap-1.5 px-1.5 py-1 rounded-full transition-colors ml-2',
              post.is_liked ? 'text-danger' : 'text-label-quaternary hover:text-danger hover:bg-danger/10'
            )}
          >
            <Heart className={clsx('w-[18px] h-[18px]', post.is_liked && 'fill-current')} />
            {post.like_count > 0 && <span className="text-xs">{post.like_count}</span>}
          </button>

          <button
            onClick={handleSummary}
            className={clsx(
              'flex items-center gap-1.5 px-1.5 py-1 rounded-full transition-colors ml-2',
              showSum ? 'text-political' : 'text-label-quaternary hover:text-political hover:bg-political/10'
            )}
            title="AI Summary"
          >
            {sumLoad
              ? <span className="w-[18px] h-[18px] border-2 border-political border-t-transparent rounded-full animate-spin" />
              : <Sparkles className="w-[18px] h-[18px]" />
            }
          </button>

          <button
            onClick={handleShare}
            className="flex items-center gap-1.5 px-1.5 py-1 rounded-full text-label-quaternary hover:text-primary hover:bg-primary/10 transition-colors ml-2"
          >
            <Share2 className="w-[18px] h-[18px]" />
            {copied && <span className="text-xs text-primary font-medium">Copied!</span>}
          </button>
        </div>
      </div>
    </article>
  )
}

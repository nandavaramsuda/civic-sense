import { useState, useRef } from 'react'
import { X, Sparkles, Plus, Trash2, MapPin, Eye, EyeOff, ChevronDown, ChevronUp, ImagePlus, Video, X as XIcon } from 'lucide-react'
import { postsApi, aiApi } from '../services/api'
import { useLocation } from '../context/LocationContext'
import type { PostType } from '../types'
import { POST_TYPE_META } from '../types'
import clsx from 'clsx'

interface Props { onClose: () => void; onCreated?: () => void }

const POST_TYPES: PostType[] = ['digital_strike', 'civic_issue', 'event', 'political_event', 'general']
const POLL_DURATIONS = [
  { value: '1d', label: '1 Day' },
  { value: '3d', label: '3 Days' },
  { value: '7d', label: '7 Days' },
]

export default function CreatePostModal({ onClose, onCreated }: Props) {
  const { hierarchy, activeFeedLocationId } = useLocation()

  const [step, setStep]           = useState<'type' | 'content'>('type')
  const [postType, setPostType]   = useState<PostType>('general')
  const [title, setTitle]         = useState('')
  const [content, setContent]     = useState('')
  const [tags, setTags]           = useState<string[]>([])
  const [tagInput, setTagInput]   = useState('')
  const [isAnon, setIsAnon]       = useState(false)
  const [showPoll, setShowPoll]   = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions]   = useState(['', ''])
  const [pollDuration, setPollDuration] = useState('3d')
  const [loading, setLoading]       = useState(false)
  const [aiLoading, setAiLoading]   = useState(false)
  const [error, setError]           = useState('')
  const [aiInput, setAiInput]       = useState('')
  const [showAIHelper, setShowAIHelper] = useState(false)
  const [modRejected, setModRejected]   = useState(false)
  const [mediaUrls, setMediaUrls]   = useState<string[]>([])
  const [uploading, setUploading]   = useState(false)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const videoInputRef = useRef<HTMLInputElement>(null)

  const meta = POST_TYPE_META[postType]
  const locationLabel = hierarchy?.area?.name ?? hierarchy?.city?.name ?? ''

  const handleAIHelp = async () => {
    if (!aiInput.trim()) return
    setAiLoading(true)
    try {
      const res = await aiApi.helpWrite(aiInput, postType, locationLabel)
      setTitle(res.title)
      setContent(res.content)
      setTags(res.tags)
      setShowAIHelper(false)
      setAiInput('')
    } catch {
      // Ollama may be offline — graceful fallback
      setTitle(aiInput.slice(0, 100))
    } finally {
      setAiLoading(false)
    }
  }

  const handleMediaUpload = async (files: FileList | null) => {
    if (!files || mediaUrls.length >= 4) return
    setUploading(true)
    try {
      const remaining = 4 - mediaUrls.length
      const toUpload = Array.from(files).slice(0, remaining)
      const uploaded = await Promise.all(toUpload.map(f => postsApi.uploadMedia(f)))
      setMediaUrls(prev => [...prev, ...uploaded.map(r => r.url)])
    } catch { setError('Failed to upload file') } finally { setUploading(false) }
  }

  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, '').toLowerCase()
    if (t && !tags.includes(t) && tags.length < 5) {
      setTags([...tags, t])
      setTagInput('')
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !content.trim()) return
    setLoading(true)
    setError('')
    try {
      const data: Record<string, unknown> = {
        post_type: postType,
        title: title.trim(),
        content: content.trim(),
        tags,
        is_anonymous: isAnon,
        location_id: activeFeedLocationId,
        media_urls: mediaUrls,
      }
      if (showPoll && pollQuestion.trim()) {
        const validOptions = pollOptions.filter(o => o.trim())
        if (validOptions.length >= 2) {
          data.poll = {
            question: pollQuestion.trim(),
            options: validOptions.map(o => ({ option_text: o.trim() })),
            duration: pollDuration,
          }
        }
      }
      const post = await postsApi.create(data)
      if (post.status === 'rejected') {
        setModRejected(true)
        setLoading(false)
        return
      }
      onCreated?.()
      onClose()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg ?? 'Failed to create post')
    } finally {
      setLoading(false)
    }
  }

  if (modRejected) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
        <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-modal p-6 text-center animate-scale-in">
          <div className="w-16 h-16 bg-strike-light rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">⚠️</span>
          </div>
          <h3 className="font-bold text-label-primary text-lg mb-2">Content Flagged</h3>
          <p className="text-sm text-label-secondary mb-6">
            Our AI moderation flagged your post as potentially harmful. Please review your content and try again.
          </p>
          <div className="flex gap-3">
            <button onClick={onClose} className="btn-secondary flex-1">Discard</button>
            <button onClick={() => setModRejected(false)} className="btn-primary flex-1">Edit Post</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-modal animate-slide-up max-h-[92dvh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-separator flex-shrink-0">
          {step === 'content' && (
            <button onClick={() => setStep('type')} className="btn-ghost btn-sm">← Back</button>
          )}
          <h3 className="font-semibold text-label-primary">
            {step === 'type' ? 'What are you posting?' : 'Write your post'}
          </h3>
          <button onClick={onClose} className="btn-icon"><X className="w-4 h-4" /></button>
        </div>

        {/* Step 1: Post type */}
        {step === 'type' && (
          <div className="p-4 space-y-3 overflow-y-auto">
            <p className="text-sm text-label-tertiary">Choose the type of post</p>
            <div className="grid grid-cols-1 gap-2">
              {POST_TYPES.map(type => {
                const m = POST_TYPE_META[type]
                return (
                  <button
                    key={type}
                    onClick={() => { setPostType(type); setStep('content') }}
                    className={clsx(
                      'flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left',
                      postType === type
                        ? 'border-current shadow-card'
                        : 'border-separator hover:border-current/30'
                    )}
                    style={{ color: m.color, borderColor: postType === type ? m.color : undefined }}
                  >
                    <span className="text-2xl">{m.icon}</span>
                    <div>
                      <p className="font-semibold text-label-primary">{m.label}</p>
                      <p className="text-xs text-label-tertiary">
                        {type === 'digital_strike' && 'Report a civic problem demanding attention'}
                        {type === 'civic_issue' && 'Infrastructure, utilities, sanitation issues'}
                        {type === 'event' && 'Community events, meetups, drives'}
                        {type === 'political_event' && 'Political news, rallies, announcements'}
                        {type === 'general' && 'Anything on your mind about your city'}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Step 2: Content */}
        {step === 'content' && (
          <form onSubmit={submit} className="flex flex-col flex-1 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Post type badge */}
              <div className="flex items-center justify-between">
                <span className={meta.badgeClass}>{meta.icon} {meta.label}</span>
                {locationLabel && (
                  <span className="flex items-center gap-1 text-xs text-label-tertiary">
                    <MapPin className="w-3 h-3" /> {locationLabel}
                  </span>
                )}
              </div>

              {/* AI Helper toggle */}
              <button
                type="button"
                onClick={() => setShowAIHelper(!showAIHelper)}
                className="w-full flex items-center justify-between p-3 bg-political-light border border-political-border rounded-xl"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-political" />
                  <span className="text-sm font-medium text-political">AI Writing Helper</span>
                  <span className="text-xs text-political/70">(powered by Ollama)</span>
                </div>
                {showAIHelper ? <ChevronUp className="w-4 h-4 text-political" /> : <ChevronDown className="w-4 h-4 text-political" />}
              </button>

              {showAIHelper && (
                <div className="p-3 bg-political-light border border-political-border rounded-xl space-y-2 animate-fade-in">
                  <p className="text-xs text-political font-medium">Describe your issue in rough words — AI will write it professionally</p>
                  <textarea
                    className="w-full bg-white border border-political-border rounded-xl px-3 py-2 text-sm text-label-primary placeholder:text-label-quaternary focus:outline-none focus:ring-2 focus:ring-political/30 resize-none"
                    rows={3}
                    placeholder="e.g. 'big pothole on main road near temple causing bike accidents for 2 weeks'"
                    value={aiInput}
                    onChange={e => setAiInput(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={handleAIHelp}
                    disabled={aiLoading || !aiInput.trim()}
                    className="flex items-center gap-2 btn text-sm font-medium text-white bg-political hover:bg-purple-700 px-4 py-2 rounded-xl disabled:opacity-50"
                  >
                    {aiLoading
                      ? <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      : <Sparkles className="w-3.5 h-3.5" />
                    }
                    {aiLoading ? 'Generating...' : 'Generate Post'}
                  </button>
                </div>
              )}

              {/* Title */}
              <input
                className="input font-medium"
                placeholder="Post title"
                value={title}
                onChange={e => setTitle(e.target.value)}
                required
                maxLength={255}
              />

              {/* Content */}
              <textarea
                className="textarea"
                rows={5}
                placeholder="Describe in detail what's happening..."
                value={content}
                onChange={e => setContent(e.target.value)}
                required
                minLength={10}
              />

              {/* Media upload */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input ref={imageInputRef} type="file" accept="image/*" multiple className="hidden"
                    onChange={e => handleMediaUpload(e.target.files)} />
                  <input ref={videoInputRef} type="file" accept="video/*" className="hidden"
                    onChange={e => handleMediaUpload(e.target.files)} />
                  <button type="button" onClick={() => imageInputRef.current?.click()}
                    disabled={uploading || mediaUrls.length >= 4}
                    className="flex items-center gap-1.5 text-sm text-label-secondary hover:text-primary disabled:opacity-40 transition-colors">
                    <ImagePlus className="w-4 h-4" /> Photo
                  </button>
                  <button type="button" onClick={() => videoInputRef.current?.click()}
                    disabled={uploading || mediaUrls.length >= 4}
                    className="flex items-center gap-1.5 text-sm text-label-secondary hover:text-primary disabled:opacity-40 transition-colors">
                    <Video className="w-4 h-4" /> Video
                  </button>
                  {uploading && <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin self-center" />}
                </div>

                {mediaUrls.length > 0 && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {mediaUrls.map((url, i) => (
                      <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-surface-sunken group">
                        {/\.(mp4|mov|webm)$/i.test(url)
                          ? <video src={url} className="w-full h-full object-cover" />
                          : <img src={url} alt="" className="w-full h-full object-cover" />
                        }
                        <button type="button"
                          onClick={() => setMediaUrls(prev => prev.filter((_, j) => j !== i))}
                          className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <XIcon className="w-3 h-3 text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tags */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    className="input"
                    placeholder="Add tag (e.g. roads)"
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }}
                  />
                  <button type="button" onClick={addTag} className="btn-secondary flex-shrink-0">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map(t => (
                      <span key={t} className="flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                        #{t}
                        <button type="button" onClick={() => setTags(tags.filter(x => x !== t))}>
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Poll toggle */}
              <button
                type="button"
                onClick={() => setShowPoll(!showPoll)}
                className="flex items-center gap-2 text-sm text-label-secondary hover:text-label-primary"
              >
                <span className={`w-8 h-5 rounded-full transition-colors ${showPoll ? 'bg-primary' : 'bg-separator'}`}>
                  <span className={`block w-4 h-4 bg-white rounded-full m-0.5 transition-transform shadow ${showPoll ? 'translate-x-3' : ''}`} />
                </span>
                Add a poll
              </button>

              {showPoll && (
                <div className="space-y-3 p-3 bg-surface-raised rounded-xl animate-fade-in">
                  <input
                    className="input"
                    placeholder="Poll question"
                    value={pollQuestion}
                    onChange={e => setPollQuestion(e.target.value)}
                  />
                  {pollOptions.map((opt, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        className="input"
                        placeholder={`Option ${i + 1}`}
                        value={opt}
                        onChange={e => {
                          const updated = [...pollOptions]
                          updated[i] = e.target.value
                          setPollOptions(updated)
                        }}
                      />
                      {pollOptions.length > 2 && (
                        <button type="button" onClick={() => setPollOptions(pollOptions.filter((_, j) => j !== i))} className="btn-icon text-danger">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 4 && (
                    <button type="button" onClick={() => setPollOptions([...pollOptions, ''])} className="btn-ghost btn-sm">
                      <Plus className="w-3.5 h-3.5" /> Add option
                    </button>
                  )}
                  <div className="flex gap-2">
                    {POLL_DURATIONS.map(d => (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setPollDuration(d.value)}
                        className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          pollDuration === d.value ? 'bg-primary text-white border-primary' : 'border-separator text-label-secondary hover:border-primary/40'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Anonymous toggle */}
              <button
                type="button"
                onClick={() => setIsAnon(!isAnon)}
                className="flex items-center gap-2 text-sm text-label-secondary hover:text-label-primary"
              >
                {isAnon ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                Post {isAnon ? 'anonymously' : 'with your name'}
              </button>

              {error && (
                <p className="text-sm text-danger bg-strike-light border border-strike-border rounded-xl px-3 py-2">{error}</p>
              )}
            </div>

            {/* Submit */}
            <div className="p-4 border-t border-separator flex-shrink-0">
              <button type="submit" disabled={loading || !title.trim() || !content.trim()} className="btn-primary btn-lg w-full">
                {loading
                  ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : `Post ${meta.label}`
                }
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

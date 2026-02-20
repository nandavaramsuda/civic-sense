import { useState } from 'react'
import { Clock, CheckCircle2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { postsApi } from '../services/api'
import { useAuth } from '../context/AuthContext'
import type { Poll } from '../types'
import clsx from 'clsx'

interface Props {
  poll: Poll
  postId: string
  onVoted?: (updatedPoll: Poll) => void
}

export default function PollWidget({ poll: initialPoll, postId, onVoted }: Props) {
  const { isAuthenticated } = useAuth()
  const [poll, setPoll]     = useState(initialPoll)
  const [voting, setVoting] = useState<string | null>(null)

  const hasVoted   = !!poll.user_voted_option_id
  const isExpired  = poll.is_expired || new Date(poll.expires_at) < new Date()
  const showResults = hasVoted || isExpired

  const handleVote = async (optionId: string) => {
    if (!isAuthenticated || hasVoted || isExpired || voting) return
    setVoting(optionId)
    try {
      await postsApi.votePoll(postId, optionId)
      // Optimistic update
      const updated: Poll = {
        ...poll,
        user_voted_option_id: optionId,
        total_votes: poll.total_votes + 1,
        options: poll.options.map(o => {
          if (o.id !== optionId) return o
          const newCount = o.vote_count + 1
          return { ...o, vote_count: newCount, percentage: Math.round(newCount / (poll.total_votes + 1) * 100) }
        }),
      }
      // Recalculate percentages
      const total = updated.total_votes
      updated.options = updated.options.map(o => ({
        ...o,
        percentage: Math.round(o.vote_count / total * 100)
      }))
      setPoll(updated)
      onVoted?.(updated)
    } catch { /* ignore */ } finally {
      setVoting(null)
    }
  }

  return (
    <div className="mt-3 p-4 bg-surface-raised rounded-2xl space-y-3">
      <p className="text-sm font-semibold text-label-primary">{poll.question}</p>

      <div className="space-y-2">
        {poll.options.map(option => {
          const isSelected = poll.user_voted_option_id === option.id
          const isLoadingThis = voting === option.id

          return (
            <button
              key={option.id}
              disabled={showResults || !isAuthenticated || !!voting}
              onClick={() => handleVote(option.id)}
              className={clsx(
                'w-full relative overflow-hidden rounded-xl text-left transition-all duration-200',
                showResults ? 'cursor-default' : 'hover:opacity-80 active:scale-[0.98]',
                !showResults && isAuthenticated && 'cursor-pointer'
              )}
            >
              {/* Progress bar background */}
              {showResults && (
                <div
                  className={clsx(
                    'absolute inset-y-0 left-0 rounded-xl transition-all duration-500',
                    isSelected ? 'bg-primary/20' : 'bg-surface-sunken'
                  )}
                  style={{ width: `${option.percentage}%` }}
                />
              )}

              {/* Content */}
              <div className={clsx(
                'relative flex items-center justify-between px-3 py-2.5 rounded-xl border',
                showResults
                  ? isSelected ? 'border-primary/40 bg-transparent' : 'border-separator bg-transparent'
                  : 'border-separator bg-white hover:border-primary/40'
              )}>
                <div className="flex items-center gap-2">
                  {showResults && isSelected && (
                    <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                  )}
                  <span className={clsx(
                    'text-sm',
                    isSelected ? 'font-semibold text-label-primary' : 'text-label-secondary'
                  )}>
                    {option.option_text}
                  </span>
                  {isLoadingThis && (
                    <span className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  )}
                </div>
                {showResults && (
                  <span className={clsx(
                    'text-sm font-semibold flex-shrink-0',
                    isSelected ? 'text-primary' : 'text-label-tertiary'
                  )}>
                    {option.percentage}%
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>

      <div className="flex items-center gap-2 text-xs text-label-tertiary">
        <Clock className="w-3.5 h-3.5" />
        <span>
          {poll.total_votes} vote{poll.total_votes !== 1 ? 's' : ''} ·{' '}
          {isExpired
            ? 'Poll ended'
            : `Ends ${formatDistanceToNow(new Date(poll.expires_at), { addSuffix: true })}`
          }
        </span>
        {!isAuthenticated && !showResults && (
          <span className="ml-auto text-primary">Sign in to vote</span>
        )}
      </div>
    </div>
  )
}

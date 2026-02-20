export type PostType = 'digital_strike' | 'civic_issue' | 'event' | 'political_event' | 'general';
export type PostStatus = 'pending_moderation' | 'published' | 'rejected';
export type LocationType = 'neighborhood' | 'area' | 'city' | 'state' | 'country';
export type FeedLevel = 'neighborhood' | 'area' | 'city' | 'state' | 'all';
export type SortOrder = 'latest' | 'trending';

export interface Location {
  id: string;
  name: string;
  type: LocationType;
  parent_id?: string;
  state_name?: string;
  city_name?: string;
  country: string;
  created_at: string;
}

export interface LocationHierarchy {
  neighborhood?: Location;
  area?: Location;
  city?: Location;
  state?: Location;
}

export interface User {
  id: string;
  display_name: string;
  email?: string;
  phone_number?: string;
  avatar_url?: string;
  bio?: string;
  is_verified: boolean;
  home_location_id?: string;
  current_lat?: number;
  current_lng?: number;
  created_at: string;
}

export interface PollOption {
  id: string;
  option_text: string;
  vote_count: number;
  order_index: number;
  percentage: number;
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  total_votes: number;
  expires_at: string;
  user_voted_option_id?: string;
  is_expired: boolean;
}

export interface Post {
  id: string;
  post_type: PostType;
  title: string;
  content: string;
  address?: string;
  tags: string[];
  media_urls: string[];
  is_anonymous: boolean;
  status: PostStatus;
  like_count: number;
  comment_count: number;
  view_count: number;
  ai_summary?: string;
  created_at: string;
  updated_at: string;
  author?: User;
  location?: Location;
  poll?: Poll;
  is_liked: boolean;
}

export interface Comment {
  id: string;
  content: string;
  like_count: number;
  created_at: string;
  author?: User;
  replies: Comment[];
}

export interface FeedResponse {
  posts: Post[];
  total: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

// Post type metadata
export const POST_TYPE_META: Record<PostType, { label: string; color: string; badgeClass: string; icon: string }> = {
  digital_strike:  { label: 'Digital Strike',   color: '#FF3B30', badgeClass: 'badge-strike',    icon: '⚡' },
  civic_issue:     { label: 'Civic Issue',       color: '#FF9500', badgeClass: 'badge-civic',     icon: '🏗️' },
  event:           { label: 'Event',             color: '#34C759', badgeClass: 'badge-event',     icon: '📅' },
  political_event: { label: 'Political Event',   color: '#AF52DE', badgeClass: 'badge-political', icon: '🗳️' },
  general:         { label: 'General',           color: '#007AFF', badgeClass: 'badge-general',   icon: '💬' },
};

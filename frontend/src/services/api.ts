import axios from 'axios';
import type { AuthResponse, FeedResponse, Post, Comment, Location, LocationHierarchy } from '../types';

const api = axios.create({ baseURL: '/api/v1' });

// Auto-attach token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cs_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── Auth ──────────────────────────────────────────────────────────────────
export const authApi = {
  register: (data: { display_name: string; password: string; email?: string; phone_number?: string; home_location_id?: string }) =>
    api.post<AuthResponse>('/auth/register', data).then(r => r.data),

  login: (identifier: string, password: string) =>
    api.post<AuthResponse>('/auth/login', { identifier, password }).then(r => r.data),

  me: () => api.get<AuthResponse['user']>('/auth/me').then(r => r.data),

  updateLocation: (lat: number, lng: number) =>
    api.put('/auth/me/location', { latitude: lat, longitude: lng }),

  // OTP login
  sendOtp: (phone: string) =>
    api.post<{ message: string; dev_otp?: string }>('/auth/otp/send', { phone }).then(r => r.data),

  verifyOtp: (phone: string, otp: string, display_name?: string) =>
    api.post<AuthResponse>('/auth/otp/verify', { phone, otp, display_name }).then(r => r.data),

  // Google OAuth
  googleLogin: (id_token: string) =>
    api.post<AuthResponse>('/auth/google', { id_token }).then(r => r.data),
};

// ─── Locations ─────────────────────────────────────────────────────────────
export const locationApi = {
  resolveGPS: (lat: number, lng: number) =>
    api.post<LocationHierarchy>('/locations/resolve', { latitude: lat, longitude: lng }).then(r => r.data),

  getStates: () => api.get<Location[]>('/locations/states').then(r => r.data),

  getCities: (stateId?: string) =>
    api.get<Location[]>('/locations/cities', { params: stateId ? { state_id: stateId } : {} }).then(r => r.data),

  getAreas: (cityId: string) =>
    api.get<Location[]>('/locations/areas', { params: { city_id: cityId } }).then(r => r.data),

  getNeighborhoods: (areaId: string) =>
    api.get<Location[]>('/locations/neighborhoods', { params: { area_id: areaId } }).then(r => r.data),

  search: (q: string) =>
    api.get<Location[]>('/locations/search', { params: { q } }).then(r => r.data),

  getById: (id: string) =>
    api.get<Location>(`/locations/${id}`).then(r => r.data),

  createFromNominatim: (data: { name: string; lat: number; lng: number; state_name?: string; country_name: string }) =>
    api.post<Location>('/locations/from-nominatim', data).then(r => r.data),
};

// ─── Nominatim (OpenStreetMap geocoding) ────────────────────────────────────
export interface NominatimResult {
  osm_id: number
  display_name: string
  lat: string
  lon: string
  address: {
    city?: string
    town?: string
    village?: string
    suburb?: string
    state?: string
    country?: string
    country_code?: string
  }
}

export const nominatimApi = {
  search: async (q: string): Promise<NominatimResult[]> => {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=8`
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en', 'User-Agent': 'CivicSense/1.0' },
    })
    return res.json()
  },
};

// ─── Feed ──────────────────────────────────────────────────────────────────
export const feedApi = {
  get: (params: { location_id?: string; post_type?: string; sort?: string; page?: number; page_size?: number }) =>
    api.get<FeedResponse>('/feed/', { params }).then(r => r.data),

  getNearby: (lat: number, lng: number, sort = 'latest', page = 1) =>
    api.get<FeedResponse>('/feed/nearby', { params: { lat, lng, sort, page } }).then(r => r.data),
};

// ─── Posts ─────────────────────────────────────────────────────────────────
export const postsApi = {
  create: (data: object) => api.post<Post>('/posts/', data).then(r => r.data),

  getById: (id: string) => api.get<Post>(`/posts/${id}`).then(r => r.data),

  like: (id: string) => api.post<{ liked: boolean; like_count: number }>(`/posts/${id}/like`).then(r => r.data),

  addComment: (id: string, content: string, parent_id?: string) =>
    api.post<Comment>(`/posts/${id}/comment`, { content, parent_id }).then(r => r.data),

  getComments: (id: string, page = 1) =>
    api.get<Comment[]>(`/posts/${id}/comments`, { params: { page } }).then(r => r.data),

  getSummary: (id: string) =>
    api.get<{ summary: string; generated_at: string }>(`/posts/${id}/summary`).then(r => r.data),

  votePoll: (postId: string, optionId: string) =>
    api.post(`/posts/${postId}/poll/vote`, null, { params: { option_id: optionId } }).then(r => r.data),

  uploadMedia: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return api.post<{ url: string; type: 'image' | 'video'; filename: string }>(
      '/posts/upload-media', form, { headers: { 'Content-Type': 'multipart/form-data' } }
    ).then(r => r.data)
  },
};

// ─── AI ────────────────────────────────────────────────────────────────────
export const aiApi = {
  helpWrite: (user_input: string, post_type: string, location?: string) =>
    api.post<{ title: string; content: string; tags: string[] }>('/ai/help-write', { user_input, post_type, location }).then(r => r.data),

  health: () => api.get('/ai/health').then(r => r.data),
};

export default api;

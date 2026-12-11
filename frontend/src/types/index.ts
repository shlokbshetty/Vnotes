export interface KeyMoment {
  time: string;
  label: string;
}

export type PlanTier = 'free' | 'pro' | 'enterprise';

export interface Recording {
  id: string;
  filename: string;
  originalName: string;
  duration: number;
  size: number;
  type: string;
  isVideo: boolean;
  notes?: string;
  transcription?: string;
  summary?: string;
  keyPoints?: string[];
  actionItems?: string[];
  keyMoments?: KeyMoment[];
  tags?: string[];
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface RecordingPatch {
  originalName?: string;
  notes?: string;
  transcription?: string;
  tags?: string[];
  folderId?: string | null;
  isFavorite?: boolean;
  isArchived?: boolean;
  duration?: number;
}

export interface RecordingQueryParams {
  q?: string;
  type?: 'audio' | 'video';
  favorite?: boolean;
  archived?: boolean;
  folderId?: string;
  tag?: string;
  status?: 'transcribed' | 'pending';
  sort?: 'newest' | 'oldest' | 'duration' | 'title';
}

export interface Folder {
  id: string;
  name: string;
  color: 'blue' | 'green' | 'red' | 'amber' | 'violet';
  createdAt: string;
  recordingCount: number;
}

export interface ShareLink {
  token: string;
  sharePath: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface PublicSharedRecording {
  id: string;
  originalName: string;
  duration: number;
  type: string;
  isVideo: boolean;
  notes: string;
  transcription: string;
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  keyMoments: KeyMoment[];
  tags: string[];
  createdAt: string;
  expiresAt: string | null;
}

export interface UserPreferences {
  theme?: 'light' | 'dark' | 'system';
  defaultLanguage?: string;
  autoTranscribe?: boolean;
  defaultPlaybackSpeed?: number;
}

export interface Settings {
  userName: string;
  email: string;
  enableTranscription?: boolean;
}

// Auth types
export interface AuthUser {
  user_id: string;
  email: string;
  name: string;
  profile_picture_url?: string | null;
  plan?: PlanTier;
  onboarding_completed?: boolean;
  preferences?: UserPreferences;
  has_password?: boolean;
  account_created_timestamp?: string | null;
  last_login_timestamp?: string | null;
}

export interface AuthContextType {
  user: AuthUser | null;
  sessionToken: string | null;
  isAuthenticated: boolean;
  login: (token: string, user: AuthUser) => void;
  updateUser?: (partial: Partial<AuthUser>) => void;
  logout: () => void;
}

export interface OAuthResponse {
  success: boolean;
  sessionToken: string;
  user: AuthUser;
  expiresIn?: number;
}

export interface UsageStats {
  plan: PlanTier;
  limits: {
    maxRecordings: number | null;
    maxStorageBytes: number | null;
    maxMonthlyMinutes: number | null;
  };
  usage: {
    recordingCount: number;
    storageBytes: number;
    monthlyTranscriptionMinutes: number;
  };
  percentUsed: {
    recordings: number;
    storage: number;
    transcriptionMinutes: number;
  };
}

export interface FeedbackPayload {
  category: 'bug' | 'feature' | 'general';
  message: string;
  pageUrl?: string;
}

export interface PricingTier {
  id: string;
  name: string;
  price: number;
  description: string;
  features: string[];
  cta: string;
  isPopular?: boolean;
}

export interface PricingResponse {
  tiers: PricingTier[];
  comparison: {
    features: string[];
    tiers: Record<string, string[]>;
  };
}

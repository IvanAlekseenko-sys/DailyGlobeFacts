export type PostStatus = 'draft' | 'approved' | 'rejected' | 'rendered' | 'scheduled' | 'published' | 'failed';
export type FactCategory = 'geography' | 'history' | 'culture' | 'economy' | 'science' | 'demography' | 'records' | 'other';
export type FactCheckStatus = 'unchecked' | 'pending' | 'verified' | 'disputed' | 'unreliable';

export interface SlideContent {
  type: 'intro' | 'fact' | 'cta';
  text: string;
  emphasis?: string;
  object?: string;
  photoQuery?: string;
}

export interface Post {
  id: string;
  topic: string;
  country: string | null;
  country_code: string | null;
  country_flag: string | null;
  category: FactCategory;
  headline: string;
  description: string | null;
  body: string;
  fun_fact: string | null;
  caption: string | null;
  caption_version: number;
  engagement_question: string | null;
  hashtags: string[];
  slides: SlideContent[];
  image_urls: string[];
  music_mood: string | null;
  music_genre: string | null;
  music_keywords: string[];
  music_energy: number | null;
  music_notes: string | null;
  content_mood: { primary: string; secondary: string; intensity: number } | null;
  source_name: string | null;
  source_url: string | null;
  fact_check_status: FactCheckStatus;
  verification_notes: string | null;
  status: PostStatus;
  rejection_reason: string | null;
  failure_reason: string | null;
  openai_model: string;
  prompt_version: string;
  batch_id: string;
  batch_index: number;
  token_count: number | null;
  generation_cost_usd: number | null;
  generated_at: string;
  approved_at: string | null;
  rejected_at: string | null;
  rendered_at: string | null;
  scheduled_at: string | null;
  published_at: string | null;
  instagram_media_id: string | null;
  published_by: string;
  telegram_message_id: number | null;
  telegram_chat_id: number | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePostDto {
  topic: string;
  country?: string;
  country_code?: string;
  country_flag?: string;
  category: FactCategory;
  headline: string;
  description?: string;
  body: string;
  fun_fact?: string;
  caption?: string;
  caption_version?: number;
  hashtags?: string[];
  slides: SlideContent[];
  source_name?: string;
  source_url?: string;
  music_mood?: string;
  music_genre?: string;
  music_keywords?: string[];
  music_energy?: number;
  music_notes?: string;
  content_mood?: { primary: string; secondary: string; intensity: number };
  openai_model: string;
  prompt_version: string;
  batch_id: string;
  batch_index: number;
  token_count?: number;
  generation_cost_usd?: number;
}

export interface UpdatePostDto {
  topic?: string;
  country?: string;
  category?: FactCategory;
  headline?: string;
  description?: string;
  body?: string;
  hashtags?: string[];
  slides?: SlideContent[];
  source_name?: string;
  source_url?: string;
  fact_check_status?: FactCheckStatus;
  verification_notes?: string;
}

export interface GenerationLog {
  id: string;
  batch_id: string;
  started_at: string;
  finished_at: string | null;
  model: string;
  prompt_version: string;
  posts_generated: number;
  success_count: number;
  failed_count: number;
  total_tokens: number | null;
  total_cost_usd: number | null;
  error_message: string | null;
  created_at: string;
}

export interface PostCaption {
  id: string;
  post_id: string;
  version: number;
  caption: string;
  engagement_question: string | null;
  hashtags: string[];
  hook_score: number | null;
  openai_model: string | null;
  prompt_version: string | null;
  token_count: number | null;
  generation_cost_usd: number | null;
  is_active: boolean;
  created_at: string;
}

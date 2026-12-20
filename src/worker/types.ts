export interface Env {
  ASSETS: Fetcher;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_OWNER_CHAT_ID?: string;
  TELEGRAM_PACKER_CHAT_ID?: string;
  APP_NAME?: string;
  TIMEZONE?: string;
  MAINTENANCE_MODE?: string;
  MAINTENANCE_ISOLATE_REPORT_TRANSFER?: string;
}

export interface StaffUser {
  user_id: string;
  email: string;
  full_name: string;
  role: 'owner' | 'packer';
  is_active: boolean;
}

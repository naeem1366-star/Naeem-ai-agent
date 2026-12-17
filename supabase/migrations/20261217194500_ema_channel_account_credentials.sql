alter table public.ema_channel_accounts
  add column if not exists access_token_ciphertext text,
  add column if not exists access_token_iv text,
  add column if not exists token_expires_at timestamptz,
  add column if not exists scopes text[] not null default '{}';

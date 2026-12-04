-- Private storage for temporary Gisoo video-reference uploads.
-- Access is mediated by smooth-service using the service-role key; clients never receive it.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ema-media-references',
  'ema-media-references',
  false,
  52428800,
  array['video/mp4', 'video/quicktime']::text[]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = array['video/mp4', 'video/quicktime']::text[];

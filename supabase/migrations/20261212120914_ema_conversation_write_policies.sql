-- Restore secure cross-device conversation sync for the authenticated account.
-- The existing SELECT policy remains in place; every write is constrained to auth.uid().
revoke all on table public.ema_conversations from anon;
grant select, insert, update, delete on table public.ema_conversations to authenticated;

drop policy if exists "Users insert own EMA conversations" on public.ema_conversations;
create policy "Users insert own EMA conversations"
on public.ema_conversations for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own EMA conversations" on public.ema_conversations;
create policy "Users update own EMA conversations"
on public.ema_conversations for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete own EMA conversations" on public.ema_conversations;
create policy "Users delete own EMA conversations"
on public.ema_conversations for delete to authenticated
using ((select auth.uid()) = user_id);

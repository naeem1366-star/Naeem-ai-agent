drop policy if exists "EMA admins can read own admin row" on public.ema_admin_users;
create policy "EMA admins can read own admin row"
on public.ema_admin_users
for select
to authenticated
using (user_id = (select auth.uid()));


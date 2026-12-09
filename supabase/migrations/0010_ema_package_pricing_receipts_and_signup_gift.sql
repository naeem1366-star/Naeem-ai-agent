begin;

update public.ema_billing_settings
set credits_per_toman = 0.5, updated_at = now()
where singleton = true;

update public.ema_payment_settings
set instructions = 'شماره کارت: 5022291067207397
به نام: نعیم دهقانی
بانک پاسارگاد
پس از واریز، تصویر رسید را در همین صفحه ارسال کنید. پس از بررسی و تأیید مدیریت، اعتبار به کیف پول EMA اضافه می‌شود.',
    min_topup_toman = 500000,
    updated_at = now()
where singleton = true;

create or replace function public.ema_on_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  insert into public.ema_profiles(user_id, email, phone)
  values(new.id, new.email, nullif(new.raw_user_meta_data->>'phone_number',''))
  on conflict(user_id) do update
    set email=excluded.email,
        phone=coalesce(excluded.phone, public.ema_profiles.phone),
        updated_at=now();
  insert into public.ema_wallets(user_id) values(new.id) on conflict(user_id) do nothing;
  if tg_op = 'INSERT' then
    perform public.ema_credit_grant(
      new.id, 20, 'signup_gift', 'signup-gift:'||new.id::text,
      '۲۰ کردیت اعتبار رایگان به شما اضافه شد تا EMA را آزمایش کنید.',
      jsonb_build_object('grant_version','2')
    );
  end if;
  return new;
end;
$function$;

commit;

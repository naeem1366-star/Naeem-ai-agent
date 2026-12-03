-- Canonicalize mobile numbers collected during email-based signup.
update public.ema_profiles
set phone = case
  when phone is null or btrim(phone) = '' then null
  when left(regexp_replace(translate(phone, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g'), 2) = '00'
    then '+' || substring(regexp_replace(translate(phone, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g') from 3)
  when left(regexp_replace(translate(phone, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g'), 1) = '0'
    then '+98' || substring(regexp_replace(translate(phone, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g') from 2)
  else '+' || regexp_replace(translate(phone, '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'), '[^0-9]', '', 'g')
end
where phone is not null and btrim(phone) <> '';

create unique index if not exists ema_profiles_phone_unique
on public.ema_profiles(phone)
where phone is not null and btrim(phone) <> '';

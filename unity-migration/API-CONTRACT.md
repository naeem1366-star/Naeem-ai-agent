# قرارداد API شهر EMA Junior برای کلاینت Unity

استخراج‌شده از کد واقعی پروژه در ۲۰۲۷-۰۱-۰۱:
`supabase/functions/junior-city-v4-api/index.ts` (و `shared/*.js`)،
`junior-bootstrap-profile`، `junior-account-status` و `website/city.html`.
بک‌اند فعلی مرجع است؛ کلاینت بومی هیچ بانک، اقتصاد یا دادهٔ تازه‌ای تعریف نمی‌کند.
شناسهٔ همهٔ دارایی‌ها ثابت می‌ماند (نگاه کنید به `asset-manifest.json`).

## قاعدهٔ امنیتی — چه چیزی هرگز در کلاینت نمی‌آید

- کلید `service_role` / `SUPABASE_SECRET_KEY`، کلید مدیریتی شهر
  (`IMA_CITY_APP_KEY`) و هر کلید AI: فقط سمت سرور (متغیر محیطی Edge Function).
- در کلاینت فقط این دو مجاز است: نشانی Supabase و کلید **publishable/anon**
  عمومی (همان که در `website/city.html` هست) + توکن نشست خود کاربر.
- بلیت ورود و توکن نشست شهر فقط در حافظه نگه داشته می‌شوند؛ در
  PlayerPrefs/فایل/لاگ ذخیره نمی‌شوند. پاسخ‌های API کش عمومی ندارند
  (`Cache-Control: no-store` سمت سرور).
- همهٔ محاسبه‌های کردیت، خرید، پاداش و مالکیت سمت سرور است؛ کلاینت فقط
  درخواست می‌فرستد و نتیجهٔ سرور را نمایش می‌دهد. موجودی ارسالی از کلاینت
  هیچ‌جا پذیرفته نمی‌شود.

## نشانی‌ها

پایه: `https://<project>.supabase.co/functions/v1/`

| فانکشن | نقش |
|---|---|
| `junior-city-launch` | (سمت اپ/سرور) گرفتن نشانی ورود شهر با نشست Supabase کاربر؛ در `city.html` صدا زده می‌شود. سورسش در این مخزن نیست. |
| `junior-city-v4-api/v1/...` | API اصلی شهر؛ همهٔ مسیرها `POST` با بدنهٔ JSON |
| `junior-bootstrap-profile` | ساخت پروفایل اولیه + هدیهٔ خوش‌آمد ۳۰۰ کردیت |
| `junior-account-status` | وضعیت حساب (`GET`) |
| `junior-city-ai` | هوش مصنوعی شهر؛ فقط سرور به سرور، کلاینت مستقیم صدا نمی‌زند |

هدرهای هر درخواست شهر: `Content-Type: application/json` و
`Authorization: Bearer <توکن>`. برای فانکشن‌های حساب، هدر `apikey: <publishable>`
هم لازم است. خطا همیشه JSON با کلید `error` و کد وضعیت معنادار است
(۴۰۰ ورودی بد، ۴۰۱ نشست/بلیت نامعتبر، ۴۰۳ غیرمجاز، ۴۰۴ نیست، ۴۰۹ تعارض
نسخه/موجودی، ۴۲۹ محدودیت نرخ، ۵۰۰/۵۰۳ موقت). متن خطای شهر فارسی و قابل نمایش است.

## ۱) ورود امن با بلیت یک‌بارمصرف

جریان فعلی وب، و همان برای یونیتی:

1. کاربر در اپ/وب با ایمیل و رمز وارد Supabase Auth می‌شود
   (`signInWithPassword`؛ ساخت حساب هم فقط ایمیل/رمز، تأیید ایمیل لازم است).
2. اپ میزبان با توکن Supabase کاربر `POST junior-city-launch` را صدا می‌زند و
   نشانی ورود می‌گیرد. سمت سرور، `POST /v1/launch` با کلید مدیریتی
   (`IMA_CITY_APP_KEY`، هرگز در کلاینت) بلیت می‌سازد:
   بدنه `{room:"main", member:"<user-uuid>", canBuild, canChat, allowAI,
   canResearch, canPhoto, canPublish}` ← پاسخ `{ticket, expiresIn:60}`.
   بلیت ۶۰ ثانیه عمر دارد و فقط هش آن (`SHA-256`) در دیتابیس است.
3. کلاینت (وب یا یونیتی) بلیت را یک بار مصرف می‌کند:

```http
POST /functions/v1/junior-city-v4-api/v1/join
{"ticket": "<بلیت>"}
```

پاسخ = خروجی `init`: `{identity:{firstName,lastName}, token, book, run,
mode:"app", now, players, epoch, permissions, atlas, me}`.
`token` توکن نشست شهر است (۴ ساعت عمر، هش‌شده در سرور، نشست قبلی همان کاربر
حذف می‌شود). از این به بعد همهٔ مسیرهای شهر با
`Authorization: Bearer <token>` صدا زده می‌شوند.
در Unity as a Library بلیت از میزبان (Intent extra/پیام) می‌رسد و بلافاصله
پس از `join` از حافظه پاک می‌شود.

- `POST /v1/resume` با توکن نشست: همان خروجی `init` برای بازگشت بدون بلیت تازه.
- `POST /v1/logout` با توکن نشست: حذف نشست ← `{ok:true}`.
- توکن منقضی/نامعتبر ← ۴۰۱ با پیام «ورود منقضی شد؛ از برنامه دوباره وارد شو.»

`permissions`: `{build, chat, ai, life, economy, academy}` — کلاینت بر اساس
همین دکمه‌ها را نشان/پنهان می‌کند؛ سرور در هر اکشن دوباره بررسی می‌کند.
`me`: `{id (شمارهٔ شهروند), version, profile (ظاهر), name, bp (طرح زمین), undo, redo}`.
`atlas.lots`: فهرست زمین‌ها `{id, profile, name, version, playable, likes}`.

## ۲) پروفایل

- `POST junior-bootstrap-profile` با توکن Supabase کاربر:
  بدنهٔ اختیاری `{handle?, display_name?, city_code?}`
  (handle: `[a-z0-9_]{3,24}`، display_name حداکثر ۳۲ نویسه) ←
  `{result, welcome_credits: 300|0, next_step:"enter_game", ...}`.
  هدیهٔ ۳۰۰ کردیت فقط بار اول و با کلید idempotency سمت سرور ثبت می‌شود.
- `GET junior-account-status` با توکن Supabase ←
  `{status:"active"|"account_restricted", profile:{id,display_name}|null, ...}`.
  پروفایل برای ورود به شهر اجباری نیست.
- داخل شهر (توکن نشست شهر):
  - `POST /v1/profile` بدنه `{profile:{...}}` — ظاهر شخصیت؛ فقط مقادیر مجاز
    `shared/city.js` (actor, role, hair, hairColor, skin, tint, outfit,
    accessory, toy, car, paint) پذیرفته می‌شود؛ خودرو باید از خودروهای آزاد
    و رنگ از فینیش‌های مجاز باشد. پاسخ: snapshot.
  - `POST /v1/name` بدنه `{name}` — نام شخصیت ۲ تا ۲۴ حرف، یکتا در شهر،
    پس از ثبت قفل است. پاسخ `{ok:true, name, ...snapshot}`.
  - `POST /v1/identity` بدنه `{firstName, lastName}` — نام واقعی در پروفایل.
  - `POST /v1/reset` — بازنشانی بازیکن (محدودیت نرخ سخت).

## ۳) کردیت و کیف پول (کاملاً سمت سرور)

دو لایهٔ موجود، هر دو سروری؛ کلاینت هیچ‌کدام را محاسبه نمی‌کند:

- **کیف کردیت** (`junior_wallets.balance_credits` + دفتر `junior_credit_ledger`):
  هدیهٔ خوش‌آمد ۳۰۰، خرید فروشگاه خانه و ارتقای خانه از همین کم می‌شود.
  خواندن موجودی: اکشن `homeStoreState` در `/v1/life` (پایین).
- **کیف زندگی شهر** (pocket/vault): `POST /v1/life` با `{action:"wallet"}`
  ← `{pocket, vault}`. جابه‌جایی بانک: `{action:"save"|"take", ...}` با
  کلید درخواست؛ موجودی ناکافی ← ۴۰۹.

خریدها idempotent‌اند: هر خرید/ارتقا `request_key` یکتا
(`[a-zA-Z0-9_-]{16,80}`) می‌خواهد تا تکرار شبکه دوبار کم نکند.

## ۴) ساخت‌وساز

همه با توکن نشست شهر؛ فقط در زمین خود بازیکن (`plot` = شمارهٔ شهروند خودش)
و با `version` فعلی زمین (تعارض نسخه ← ۴۰۹، کلاینت دوباره snapshot می‌گیرد):

- `POST /v1/plan` بدنه `{plot, version, text?, point?, selected?, op?,
  strict?, remix?}` ← پیش‌نمایش `{bp, ticket, ...}`؛ بلیت پیش‌نمایش
  ۱۲۰ ثانیه عمر دارد. `remix` شمارهٔ شهروند دیگری برای کپی چالش اوست.
- `POST /v1/commit` بدنه `{plot, version, ticket}` ← snapshot تازه.
- `POST /v1/undo` و `POST /v1/redo` بدنه `{plot, version}` ← snapshot.
- `POST /v1/lots` بدنه `{ids:[...]}` (حداکثر ۱۴) ← `{designs:[{id,bp,version}]}`.
- `POST /v1/sync` بدنه `{pos?:{x,z,y,a,car,speed}, epoch?}` ← snapshot؛
  حضور و موقعیت بازیکنان دیگر. محدودیت نرخ کلی هر کاربر اعمال می‌شود.
- طرح زمین `bp`: `{items:[{id, kind, x, z, color, roof, levels, scale, turn,
  style}], rule:{seconds, ordered}}` — `kind` از کاتالوگ `shared/city.js`
  (در مانیفست دارایی آمده). مختصات محلی زمین، واحد متر، `turn` چرخش ۹۰درجه‌ای.

فروشگاه خانه و چیدمان (`POST /v1/life`، بدنه `{action, data}`):

| action | data | پاسخ |
|---|---|---|
| `homeStoreCatalog` | — | `{items:[{item_key,name_fa,category,description_fa,price_credits,asset_key,dimensions}]}` |
| `homeStoreState` | — | `{home:{level,rooms}, inventory:[{item_key,quantity}], placements:[{id,item_key,room_key,x,z,rotation}], balance_credits}` |
| `homeStoreBuy` | `{item_key, quantity(1..10), request_key}` | نتیجهٔ RPC خرید؛ کردیت ناکافی ← ۴۰۹ |
| `homeUpgrade` | `{request_key}` | نتیجهٔ ارتقا؛ سقف سطح/کردیت ← خطا |
| `homePlace` | `{item_key, room_key, x, z, rotation}` | نتیجهٔ RPC چیدمان |
| `homeRemove` | `{placement_id}` | نتیجهٔ RPC حذف |

گاراژ: `POST /v1/garage` با `{action:"state"}` ←
`{garage:{owned, titles, car, paint, pocket, purchaseEnabled:false}, ...snapshot}`؛
`{action:"select", car, paint, key}` فقط خودروهای آزاد (قیمت صفر) و رنگ‌های
مجاز؛ خرید خودروی ویژه فعلاً فعال نیست (۴۰۳) و نباید در کلاینت وعده داده شود.

## ۵) درس و مأموریت

آکادمی (`POST /v1/academy`، بدنه `{action, data?, key?}`):

- `curriculum` ← `{courses:[{id,title,description,subject,language_code,
  difficulty}], lessons:[{id,course_id,title,content,sort_order,xp_reward}],
  progress:[{lesson_id,attempts,correct,xp_awarded,completed_at}]}`.
  پاسخ درست آزمون در محتوای درس به کلاینت داده نمی‌شود؛ بررسی سمت سرور است.
- `lessonComplete` با `data:{lessonId, answerIndex}` ←
  `{correct, alreadyCompleted, xpAwarded, explanation, correctAnswer, progress}`.
  XP فقط اولین پاسخ درست (سقف ۱۰۰) و سمت سرور ثبت می‌شود.
- پژوهش روزانه: `state` (موضوع‌های امروز، کارهای من، کتابخانه)، `start`
  (`data:{day,slot}` + `key`)، `save`/`send`/`withdraw` (`data:{id,...}`).
  سقف‌ها سروری‌اند (۳ یادداشت باز، ۳ گزارش در روز، پالایش متن و ممنوعیت
  اطلاعات شخصی). اکشن‌های مدیر (`list/read/review/publish/remove/topic/
  managerState`) فقط برای مدیر آکادمی است و در کلاینت بازیکن نباید باشد.

زندگی و مأموریت (`POST /v1/life`، بدنه `{action, data?, key?}`): `state`
وضعیت کامل زندگی/شغل/مأموریت روزانه را می‌دهد؛ اکشن‌های اصلی:
`begin/checkpoint/answer/quit` (شغل و مأموریت)، `report` (گزارش مأموریت
دنیای واقعی)، `place/upgrade/collect/speed/grow/helper/supply/plant`
(خانه و باغ)، `list/develop/completeProperty/buyProperty/swap/offer/buy/
request/withdrawOrder/fulfill` (املاک و بازار، مرحلهٔ ۲ به بعد)،
`gift`، `interest/theme/notify/intro/shareRoom/hideRoom`، و سیم زندگی:
`simState/simAction/simRelationship/simFamilyCreate/simFamilyInvite/
simFamilyAccept/simFamilyDecline`. پاداش مأموریت پس از بررسی/تأیید سمت
سرور ثبت می‌شود؛ کلاینت فقط وضعیت را نشان می‌دهد.

مسیر (`POST /v1/journey`): `{action:"start"|"checkpoint"|"gate"|"seal"|
"stop", id?, step?, pos?}` برای مسیرهای پیاده/مسابقهٔ شهر.
اجتماعی: `POST /v1/say` (`{line}` از جمله‌های آماده)،
`POST /v1/reaction` (`{target, kind:"like"|"block"|"flag", on, reason?}`)،
`POST /v1/conversation` (`{message, history?, characterName?, characterRole?,
kind?}` ← `{answer, ...}`؛ نیازمند مجوز chat+ai).
`POST /v1/kick` (`{pos, yaw}`) توپ زمین فوتبال.
`POST /v1/client-error` (`{message, stack?, kind?, source?, line?, column?,
ua?}`) گزارش خطای کلاینت، بدون اطلاعات شخصی.

## تبدیل مختصات وب ← یونیتی

- واحد هر دو متر است؛ زمین شهر شبکه‌ای با گام `STEP=46` متر و ظرفیت
  `CAP=360` شهروند (`shared/city.js`). مرکز زمین شمارهٔ `id` از مارپیچ
  قطعی `grid` می‌آید و هرگز شماره‌گذاری دوباره نمی‌شود.
- وب (Three.js) راست‌دست با Y بالا؛ یونیتی چپ‌دست با Y بالا. تبدیل ثابت:
  `unity = (web.x, web.y, -web.z)` و زاویهٔ yaw قرینه می‌شود
  (`unityYaw = -webYaw`). این تبدیل باید با تست رفت‌وبرگشت سه نقطهٔ مرجع
  و یک کاراکتر ثابت (طبق دستور) در اولین بیلد واقعی بررسی شود.
- موقعیت بازیکن در API: `{x, z, y, a (yaw), car, speed}` با سقف سرعت ۳۲.

## نسخه‌بندی

مسیر شهر `/v1/` است و همین می‌ماند؛ تغییر ناسازگار فقط با نسخهٔ تازه و
دورهٔ هم‌زمانی وب و بومی. کلاینت باید خطای ۴۰۹ (تعارض نسخه) و ۴۲۹
(محدودیت نرخ) را با تلاش دوبارهٔ ملایم و پیام فارسی مدیریت کند.

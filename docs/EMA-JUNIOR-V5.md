# EMA Junior V5 — وضعیت اجرا

مبنای دستور: فایل‌های کاربر (دستور ۱۸ بخشی V5 و صفحه انتقال) و مشخصات گرافیکی سینمایی.
معماری واقعی این مخزن با مرجع دستور فرق دارد: شهر در `website/city/world/` با ماژول‌های
`city-v51.js` (شهر)، `city-sims.js` (خانه و داخلی)، `city-map.js` (نقشه سه‌بعدی)،
`city-details.js` و بک‌اند Supabase است؛ پوشه `src/` مرجع ۴٫۴ در این مخزن نیست.
پس همان اهداف با معماری واقعی ادغام شد و هیچ قابلیت فعلی حذف نشد.

## انجام‌شده در این برش
- منطقه نمونه نقشه سه‌بعدی: ۵۱ جزئیات خیابان (چراغ راهنمایی متحرک، تابلو نام فارسی،
  ایستگاه اتوبوس، سطل، دریچه، مسیر دوچرخه، سرعت‌گیر، گلدان، درخت خیابانی)،
  فواره پارک با آب و قطره متحرک، تاج درخت چندلایه با باد، پنجره روشن و هاله چراغ در تاریکی
- ماژول `city-v5.js`: سنجش فریم واقعی (FPS، میانه، p95، p99، 1% Low)، وضوح تطبیقی
  در حالت خودکار، پنل تنظیمات گرافیک فارسی پنج‌حالته، انتخاب فصل،
  بررسی واقعی WebGPU (adapter و device) با بازگشت امن به WebGL2
- راهنمای هنری `docs/ART-DIRECTION.md`
- چک‌های رگرشن تازه برای نشانگرهای V5

## از قبل موجود و حفظ‌شده
PBR و بافت پروسیجرال، ACES، محیط بازتابی، سایه نرم و تماس، آب‌وهوا و باران و گودال،
روز و شب داخلی، پروفایل کیفیت و تطبیق، ادغام هندسه، ورود همه ساختمان‌ها، خانه و حیاط
یکپارچه، کرت‌سازی توسط بچه، فروشگاه، درس روزانه، کردیت، سن، دوستان، نوتیفیکیشن.

## انجام‌نشده و دلیل
- ۱۳۵ ساختمان مستقل، مدل‌سازی Blender و GLB، ریگ ۵۰ تا ۷۰ استخوان، ۶۰ کنترل چهره:
  در این محیط ابزار مدل‌سازی و دارایی آماده نیست؛ معادل فعلی معماری ماژولار پروسیجرال است.
- WebGPU کامل: شیدرها و رندرکننده فعلی WebGL2 هستند؛ فقط قابلیت دستگاه واقعاً سنجیده
  می‌شود و مسیر پایدار WebGL2 می‌ماند. مهاجرت موتور بدون اجازه و آزمون جداگانه انجام نمی‌شود.
- SSAO/Bloom/SSR پس‌پردازشی: خطر صفحه آبی و هزینه موبایل؛ معادل سایه تماس و نور سینمایی است.
- تست گوشی واقعی و جلسه ۳۰ دقیقه‌ای: در این محیط ممکن نیست؛ تست شبیه‌سازی موبایل انجام شد.

## قدم بعدی دقیق
۱. چک چشمی روی گوشی کاربر و پسرش: منطقه نمونه، پنل گرافیک، روانی.
۲. پس از تأیید، تکثیر جزئیات خیابان و طبیعت به کل شهر و فصل‌ها به صحنه‌ها.
۳. تولید دارایی GLB با Blender در محیطی که ابزار دارد، با manifest و LOD.

## وضعیت یونیتی (مهاجرت مشروط، بخش ۱۱ دستور)

در این محیط Unity Editor نیست (مدرک در سند زیر) و هیچ بازی یونیتی‌ای ساخته یا
کامپایل نشده است؛ فقط بستهٔ آمادهٔ مهاجرت ساخته شد تا پس از فراهم‌شدن محیط و
اجازهٔ کاربر، آزمایش در شاخهٔ مستقل شروع شود. وب مرجع می‌ماند.

- [UNITY-MIGRATION.md](UNITY-MIGRATION.md) — نتیجهٔ بررسی محیط با مدرک، قدم‌های
  ساخت واقعی (Unity Hub/Editor/Android Build Support، Unity as a Library،
  URP، تست گوشی) و معیار تصمیم مهاجرت.
- [../unity-migration/API-CONTRACT.md](../unity-migration/API-CONTRACT.md) —
  قرارداد واقعی API: ورود با بلیت یک‌بارمصرف، پروفایل، کردیت سمت سرور،
  ساخت‌وساز، درس و مأموریت؛ بدون هیچ کلید خصوصی در کلاینت.
- [../unity-migration/asset-manifest.json](../unity-migration/asset-manifest.json) —
  شناسه‌های پایدار ساختمان‌ها، وسایل فروشگاه، خودروها و لباس‌ها از دادهٔ واقعی.
- [../unity-migration/EmaJuniorUnity/](../unity-migration/EmaJuniorUnity/README.md) —
  اسکلت پروژهٔ یونیتی با کلاینت C# (کامپایل‌نشده؛ dotnet/mono هم در محیط نیست).

## V5+ (۱ ژانویهٔ ۲۰۲۷) — تکثیر به کل شهر، فصل و کیفیت واقعی
- ماژول `city-v5plus.js` (لایهٔ افزایشی، بدون حذف هیچ قابلیت): نمای لایه‌ای
  ساختمان‌های شهر (قرنیز، نوار طبقه، قاب و شیشهٔ بازتابنده، بالکن و نرده،
  ناودان و لولهٔ پایین، ورودی و پله و سایبان، پلاک فارسی، حیاط و پرچین و
  مسیر سنگی و سایهٔ تماس)، بالکن و تجهیزات بام و پلاک خوانا روی نقشهٔ
  سه‌بعدی، جزئیات خیابان در جاده‌های بیرونی نقشه (چراغ، تابلو نام فارسی،
  چراغ راهنمایی، نیمکت، سطل، ایستگاه اتوبوس، گذر عابر) و میدان و خیابان
  اصلی شهر، درخت چندلایه با باد، پرچین و گل‌کاری و چمن‌تکه.
- متریال PBR پروسیجرال CanvasTexture با bump برای آسفالت، پیاده‌رو، دیوار،
  آجر، سقف، چمن و چوب؛ شیشه و رنگ خودرو Physical با بازتاب محیطی.
- فصل‌ها به هر سه صحنه (شهر، نقشه، خانه/داخلی) وصل شدند: رنگ برگ و چمن،
  نور فصل، ذرات شکوفه/گرده/برگ‌ریزان/برف و پوشش برف و برگ روی زمین.
- تنظیمات گرافیک `city-v5` روی همهٔ صحنه‌ها اعمال می‌شود: حالت رندر شهر،
  وضوح و سایهٔ نقشه و خانه، تراکم جزئیات و ذرات لایهٔ V5+.
- هیچ کامیت یا پوشی انجام نشد. تست موبایل افقی ۹۱۵×۴۱۲ مهمان با Playwright
  (SwiftShader) و رگرشن از ریشهٔ ریپو پاس شد؛ FPS گوشی واقعی اندازه‌گیری نشد.

## Sims-clean pass (1 Jan 2027, user phone screenshots)

- Reference UI: ring joystick bottom-left where the reference avatar stood,
  blue friends pill + six small green need squares beside it, five coloured
  dock squares bottom-right, small circular level/credit/clock badges on top,
  mission notebook top-left, small floor/wall buttons on the left. Measured
  button overlap = 0 in home and city (915x412).
- Square arrow pad removed everywhere; the city uses the same ring joystick.
  Home button moved clear of the joystick. Door entry is a clear pill above
  the bottom row; all 12 venue interiors + friend homes enterable.
- Wall collision is real: swept segment checks + A* pathfinding through the
  door gap for the player, family and staff; city citizens are solid-checked
  axis-separated. Nobody walks through walls.
- No big sentences over the scene: room/annex labels removed, garden tags are
  tiny icon circles (💧/➕/🧺). Garden is one-tap: tap builds the plot, tap
  waters, tap harvests; only seed choice shows a tiny icon row. No text panel.
- Roof (incl. porch) is fully cut away in plan view and shown in third
  person; plan walls are low Sims-style cutaway so the interior, furniture,
  rug and decor are clearly visible. Furniture scaled to read at house size.
- Trees/bushes are faceted multi-clump crowns (icosahedron clusters, flat
  shading) in the home yard and the city overlay, not smooth spheres on
  cylinders. Cars keep extruded profiles, glass, lights, rims and plates.
- Not committed or pushed.

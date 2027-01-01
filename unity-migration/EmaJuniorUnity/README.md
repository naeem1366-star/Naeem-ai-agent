# EmaJuniorUnity — اسکلت پروژه (ساخته‌نشده)

این پوشه اسکلت شروع مهاجرت مشروط به Unity است، نه بازی آماده. در محیط فعلی
Unity Editor و dotnet/mono نیست؛ کد C# کامپایل نشده و صحنه‌ساز فقط
جای‌نگهدار مکعبی از روی `Assets/StreamingAssets/asset-manifest.json` می‌چیند.

## ساختار

- `Packages/manifest.json` — URP، Addressables، Input System، Cinemachine،
  AI Navigation (نسخه‌های سازگار با Unity 2022.3 LTS؛ هنگام نصب Editor
  LTS دیگری، نسخه‌ها را با Package Manager به‌روز کنید).
- `ProjectSettings/ProjectVersion.txt` — نسخهٔ هدف؛ بقیهٔ ProjectSettings را
  Editor در اولین باز شدن می‌سازد.
- `Assets/Scripts/EmaJunior/`
  - `EmaConfig.cs` — فقط نشانی Supabase و کلید publishable عمومی.
  - `EmaModels.cs` — مدل دادهٔ پروفایل، کیف پول، درس و snapshot شهر.
  - `EmaApiClient.cs` — اتصال API با UnityWebRequest (join/resume/logout،
    wallet، homeStoreState، curriculum، lessonComplete، sync).
  - `SecureEntry.cs` — بلیت یک‌بارمصرف میزبان؛ فقط حافظه، بدون ذخیره‌سازی.
  - `AssetManifest.cs` — خواندن مانیفست و تبدیل مختصات وب به یونیتی.
  - `CitySceneBuilder.cs` — چیدن شهر جای‌نگهدار از مانیفست و blueprint سرور.
  - `EmaBootstrap.cs` — نقطهٔ شروع و چرخهٔ pause/resume.
- `Assets/StreamingAssets/asset-manifest.json` — کپی مانیفست دارایی.

## باز کردن

۱. Unity Hub + Editor LTS + Android Build Support (SDK/NDK/OpenJDK) نصب شود.
۲. این پوشه با Add project from disk اضافه شود؛ پکیج‌ها دانلود می‌شوند.
۳. URP Asset ساخته و در Graphics/Quality وصل شود.
۴. صحنهٔ خالی + GameObject با `EmaBootstrap` و یک `EmaConfig` پرشده
   (نشانی و کلید publishable از `website/city.html`).
۵. بیلد Development روی گوشی واقعی و مقایسهٔ همسان طبق
   `../../docs/UNITY-MIGRATION.md`.

هیچ کلید خصوصی/مدیریتی در این پروژه نیست و نباید اضافه شود؛ قرارداد کامل در
`../API-CONTRACT.md`.

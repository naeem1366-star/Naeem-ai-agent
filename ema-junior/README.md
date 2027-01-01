# EMA Junior — Android APK

ماژول اندروید جداگانه برای بازی **EMA Junior**: شهر موجود در
`website/city/world/` هنگام بیلد (فقط‌خواندنی، بدون تغییر فایل‌های شهر)
داخل APK کپی می‌شود و با یک پوستهٔ نیتیو (WebView + WebViewAssetLoader)
اجرا می‌شود. گرافیک و گیم‌پلی دقیقاً همان بازی وب است؛ این بیلد نیتیو/Unity
جداگانه نیست. شهر از اینترنت لود نمی‌شود؛ فقط API خود بازی (Supabase)
برای حساب/اقتصاد به اینترنت نیاز دارد.

- applicationId: `com.naeem.ai.junior` (کنار اپ اصلی `com.naeem.ai` نصب می‌شود)
- minSdk 26، targetSdk/compileSdk 35، افقی (sensorLandscape)، تمام‌صفحه
- فایل‌های تست `*.mjs` شهر داخل APK نمی‌روند.

## پیش‌نیاز ساخت

- JDK 17
- Gradle 8.9 (همان نسخهٔ CI در `.github/workflows/android.yml`)
- Android SDK: `platforms;android-35` و `build-tools;35.0.0`
- متغیرهای `JAVA_HOME` و `ANDROID_HOME` (یا `sdk.dir` در `local.properties`)

## ساخت

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
gradle :ema-junior:assembleDebug
# خروجی: ema-junior/build/outputs/apk/debug/ema-junior-debug.apk
```

نسخهٔ debug با کلید debug استاندارد اندروید امضا می‌شود و مستقیم روی گوشی
نصب می‌شود (برای تست). برای انتشار عمومی باید keystore ریلیز جدا ساخته و
`assembleRelease` با امضای ریلیز گرفته شود؛ در این ماژول عمداً هیچ کلید
ریلیزی گذاشته نشده است.

اسکریپت آماده: `ema-junior/build-apk.sh` (ابزارها را از PATH یا از
`~/workspace/.toolchains/android` برمی‌دارد و APK نهایی را در
`~/workspace/ema-junior.apk` می‌گذارد).

## ساخت آفلاین (بدون Gradle)

این ماژول هیچ وابستگی شخص ثالثی ندارد، پس با فقط JDK 17 + build-tools
اندروید (aapt2/d8/zipalign/apksigner) هم ساخته می‌شود — برای محیط‌های
محدود که Java اجازهٔ TCP مستقیم ندارد و Gradle نمی‌تواند پلاگین AGP را
دانلود کند:

```bash
bash ema-junior/build-apk-offline.sh
# خروجی: ~/workspace/ema-junior.apk (امضای debug، برای تست روی گوشی)
```

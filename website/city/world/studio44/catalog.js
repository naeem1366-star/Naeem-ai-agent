// Canonical Studio 4.4 catalogue data for the EMA Junior city adapter.
// Source: EMA-Junior-Studio-4.4/shared/wardrobe.js (4.4 package).
// Policy override: every item is free; no purchase, credit, or ownership gate.
(function (root) {
  "use strict";
  const names = {
    hair:"سایه کوتاه|کج کلاسیک|چتری صاف|فر ریز|دم‌اسبی|دو گوجه|موج ساحل|بلند صاف|بافت دوطرفه|کاکل بلند|باب کوتاه|حلقه بلند|نیمه‌باز|مدرن تیغی|فرق وسط|گوجه بالا|فر ابری|پیکسی|بافت پشت|آبشاری",
    tee:"یقه گرد|هفت ورزشی|پولوی کلاسیک|رگلان|بیسبال|یقه ایستاده|راه‌راه بندری|آستین بلند|دکمه‌دار|چین‌دار|مدرسه|پیراهن بلند|جلیقه بافت|ملوان|تنیس|دو لایه|اورسایز|زیپ کوتاه|کوهنورد|مجلسی",
    sweat:"اسکیت|دانشگاه|تمرین|نیم‌زیپ|کانگورو|فانوس|دوچرخه|بادگیر|سرمه|دورنگ|آستین پفی|کوهنوردی|دکمه چوبی|بارانی|شفق",
    coat:"دانشجویی|کت جین|خلبانی|بارانی بلند|جلیقه سفر|کت رسمی|شهرگرد|پافر|یقه دوبل|موتوری|پالتو|صحرایی|کیپ|زمستان|تئاتر",
    leg:"جین راسته|اسلش|کارگو|پارچه‌ای|هفت‌هشتم|کارگاهی|بگی|رکابی ورزشی|زنگوله‌ای|دامن‌شلواری|مکانیک|پلیسه|چکمه‌ای|راه‌راه|تاخورده|برمودا|رالی|کوه‌پیمایی|سوارکاری|کمربندی",
    feet:"کتانی|بسکتبال|دوندگی|کالج|ساق‌دار|اسکیت|کوهنورد|چکمه بارانی|فوتبال|تنیس|کوهستان|چسبی|دویدن سبک|رسمی|آکسفورد|پوتین|فوتسال|جورابی|سکویی|سرعت",
    hat:"کپ شهری|بافت|لبه پهن|بره|ماهیگیری|پوم‌پوم|لبه تخت|کابوی|گوش‌دار|آفتاب‌گیر|ملوان|کلاسیک|کپ برعکس|کوهنوردی|تاج",
    lens:"گرد|کتابی|خلبانی|گربه‌ای|شش‌گوش|بیضی|کلاب|ورزشی|هشت‌ضلعی|پروانه|پل دوبل|اسکی|قلب|چهارگوش|الماسی|رترو|ردیف بالا|نیم‌فریم|ستاره|فضایی",
    extra:"هدفون|کوله‌پشتی|شال|ساعت|پاپیون|کیف پست|مدال|مچ‌بند|تل|گوش‌گیر|کوله سفر|دستکش|گردنبند|دستبند مهره|دستمال گردن|دوربین|بازوبند|کیف کمری|کیف نقاشی|شنل قهرمان"
  };
  const morphs = "faceWidth faceHeight jawWidth jawAngle chinWidth chinLength chinDepth cheekWidth cheekDepth temple forehead eyeWidth spacing lid tilt eyeY browDepth browY browArch browSpan noseWidth noseLength tipDepth bridgeWidth bridgeDepth tipTilt mouthWidth upperLip lowerLip smile mouthY earSize earOut earY".split(" ");
  const bodyMeasurements = ["قد","پهنای شانه","طول بازو","حجم بازو","طول بالاتنه","عرض بالاتنه","طول پا","حجم پا"];
  const slots = Object.fromEntries(Object.entries(names).map(([slot, row]) => [slot, row.split("|").length]));
  const items = Object.entries(names).flatMap(([slot, row]) =>
    row.split("|").map((name, index) => Object.freeze({ id:slot+index, slot, index, name, price:0, free:true }))
  );
  if (items.length !== 165 || morphs.length !== 34 || bodyMeasurements.length !== 8 ||
      items.some(item => item.price !== 0 || !item.free)) {
    throw new Error("Studio 4.4 free catalogue integrity check failed");
  }
  root.EMAJuniorStudio44 = Object.freeze({
    version:1, policy:"all-free", slots:Object.freeze(slots),
    items:Object.freeze(items), morphs:Object.freeze(morphs),
    bodyMeasurements:Object.freeze(bodyMeasurements)
  });
})(typeof window !== "undefined" ? window : globalThis);

(() => {
"use strict";
const $ = id => document.getElementById(id);
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const money = value => Number(value || 0).toLocaleString("fa-IR");
const statusText = value => ({pending:"در انتظار پرداخت",receipt_submitted:"رسید ارسال شده",paid:"پرداخت تأیید شده",rejected:"رد شده",cancelled:"لغو شده"})[String(value || "").toLowerCase()] || String(value || "نامشخص");

async function loadPlus() {
  const root = $("emaPlusContent");
  if (!root) return;
  root.innerHTML = '<div class="ema-core-head"><div><span class="tag">EMA PLUS</span><h2>ایما پلاس</h2><p>پلن‌ها و اعتبار حساب از سرویس امن ایما دریافت می‌شوند.</p></div><button class="btn secondary" id="emaPlusRefresh" type="button">به‌روزرسانی</button></div><div class="ema-core-loading">در حال دریافت پلن‌ها و وضعیت حساب…</div>';
  $("emaPlusRefresh")?.addEventListener("click", loadPlus);
  try {
    if (typeof window.emaRequest !== "function") throw new Error("درگاه حساب هنوز آماده نیست؛ صفحه را دوباره بارگذاری کن.");
    const results = await Promise.allSettled([
      window.emaRequest("/v1/billing/catalog"),
      window.emaRequest("/v1/billing/orders")
    ]);
    if (results[0].status !== "fulfilled") throw results[0].reason;
    const catalog = results[0].value || {};
    const orders = results[1].status === "fulfilled" ? (results[1].value?.orders || []) : [];
    const plans = Array.isArray(catalog.plans) ? catalog.plans : [];
    const subscriptionOrders = orders.filter(order => /subscription|plan/i.test(String(order.purpose || order.order_type || "")));
    root.innerHTML = '<div class="ema-core-head"><div><span class="tag">EMA PLUS</span><h2>ایما پلاس</h2><p>پلن‌ها و وضعیت پرداختی که واقعاً در حساب ایما ثبت شده‌اند.</p></div><button class="btn secondary" id="emaPlusRefresh" type="button">به‌روزرسانی</button></div>' +
      '<div class="ema-plus-summary"><div><small>اعتبار فعلی حساب</small><strong>' + (catalog.balanceCredits == null ? "—" : money(catalog.balanceCredits) + " کردیت") + '</strong></div><div><small>تعداد پلن‌های قابل سفارش</small><strong>' + money(plans.length) + '</strong></div></div>' +
      '<div class="ema-core-section"><div class="ema-core-section-title"><h3>پلن‌های فعال در سرور</h3><span>قیمت و مدت از کاتالوگ حساب</span></div><div class="ema-plus-plans">' +
      (plans.map(plan => '<article class="ema-plus-plan"><div class="ema-plus-plan-top"><span class="tag">EMA PLUS</span><span class="ema-plus-price">' + money(plan.price_toman) + ' تومان</span></div><h4>' + esc(plan.name || "پلن ایما") + '</h4><p>' + money(plan.duration_days) + ' روز اعتبار · ' + money(plan.ai_credit_percent) + '٪ اعتبار هوش مصنوعی</p><button class="btn ema-buy-plan" type="button" data-plan="' + esc(plan.id) + '">سفارش این پلن</button></article>').join("") || '<div class="ema-core-empty">در حال حاضر پلنی در کاتالوگ سرور برای سفارش منتشر نشده است.</div>') +
      '</div></div>' +
      '<div class="ema-core-section"><div class="ema-core-section-title"><h3>سفارش‌های اشتراک</h3><span>وضعیت واقعی سفارش‌ها</span></div><div class="ema-core-orders">' +
      (subscriptionOrders.map(order => '<div class="ema-core-order"><div><b>' + esc(order.plan_name || order.purpose || "سفارش اشتراک") + '</b><small>' + money(order.amount_toman) + ' تومان</small></div><span class="ema-core-status">' + esc(statusText(order.status)) + '</span></div>').join("") || '<div class="ema-core-empty">سفارش اشتراکی برای نمایش ثبت نشده است.</div>') +
      '</div></div><div class="ema-core-actions"><button class="btn" id="emaPlusWallet" type="button">کیف پول و پرداخت‌ها</button><span class="hint">فعال بودن اشتراک فقط پس از تأیید سرور مشخص می‌شود؛ سفارش ثبت‌شده به‌تنهایی به معنی فعال شدن پلن نیست.</span></div>';
    $("emaPlusRefresh")?.addEventListener("click", loadPlus);
    $("emaPlusWallet")?.addEventListener("click", () => window.emaOpenTool?.("wallet"));
    root.querySelectorAll(".ema-buy-plan").forEach(button => button.addEventListener("click", async () => {
      const planId = button.dataset.plan;
      if (!planId || button.disabled) return;
      button.disabled = true;
      button.textContent = "در حال ثبت سفارش…";
      try {
        const result = await window.emaRequest("/v1/billing/orders", {
          method: "POST",
          body: JSON.stringify({purpose:"subscription", planId, idempotencyKey:crypto.randomUUID()})
        });
        if (typeof window.toast === "function") window.toast("سفارش اشتراک ثبت شد؛ وضعیت و ادامه پرداخت را در کیف پول ببین.");
        await loadPlus();
      } catch (error) {
        if (typeof window.toast === "function") window.toast("ثبت سفارش ناموفق بود: " + (error?.message || "خطای نامشخص"));
        button.disabled = false;
        button.textContent = "سفارش این پلن";
      }
    }));
  } catch (error) {
    root.innerHTML = '<div class="ema-core-head"><div><span class="tag">EMA PLUS</span><h2>ایما پلاس</h2><p>دسترسی به اطلاعات اشتراک حساب ممکن نشد.</p></div><button class="btn secondary" id="emaPlusRefresh" type="button">تلاش دوباره</button></div><div class="ema-core-error">' + esc(error?.message || "خطای نامشخص") + '</div><button class="btn" type="button" id="emaPlusWallet">رفتن به کیف پول</button>';
    $("emaPlusRefresh")?.addEventListener("click", loadPlus);
    $("emaPlusWallet")?.addEventListener("click", () => window.emaOpenTool?.("wallet"));
  }
}

const connectors = [
  {id:"gmail",name:"Gmail",kind:"ایمیل و مکاتبات",description:"جست‌وجو و خلاصه‌سازی ایمیل‌ها و آماده‌سازی پیش‌نویس با مجوز محدود حساب."},
  {id:"github",name:"GitHub",kind:"توسعه نرم‌افزار",description:"دسترسی مجاز به مخازن، Issueها، Pull Requestها و گردش کار توسعه."},
  {id:"canva",name:"Canva",kind:"طراحی و محتوا",description:"ساخت، بازبینی و ویرایش طرح‌ها و محتوای بصری در حساب Canva."},
  {id:"higgsfield",name:"Higgsfield",kind:"تولید رسانه",description:"دسترسی به ابزارهای تولید تصویر، ویدئو و محتوای تبلیغاتی."},
  {id:"telegram",name:"Telegram Bot",kind:"پیام‌رسان و اعلان",description:"اتصال ربات ایما برای فرمان‌ها، اعلان‌ها و گردش کارهای مجاز."}
];
async function telegramApi(path, method="GET") {
  const sessionResult = await sb.auth.getSession();
  const token = sessionResult.data?.session?.access_token;
  if (!token) throw new Error("برای مدیریت ربات تلگرام ابتدا وارد حساب شو.");
  const response = await fetch(SUPABASE_URL + "/functions/v1/ema-telegram/" + path, {
    method,
    headers: { Authorization: "Bearer " + token, apikey: SUPABASE_KEY, "Content-Type": "application/json" }
  });
  const raw = await response.text();
  let data = {};
  try { data = JSON.parse(raw); } catch {}
  if (!response.ok) throw new Error(data.message || data.error || "خطای اتصال تلگرام " + response.status);
  return data;
}
async function refreshTelegramStatus() {
  const status = $("emaTelegramStatusText"), setup = $("emaTelegramSetup"), open = $("emaTelegramOpen");
  if (status) status.textContent = "در حال بررسی وضعیت ربات…";
  try {
    const data = await telegramApi("status");
    const webhook = data.webhook === "active" ? "وبهوک فعال" : data.webhook === "different_url" ? "وبهوک روی نشانی دیگری تنظیم شده" : data.webhook === "check_failed" ? "بررسی وبهوک ناموفق" : "وبهوک تنظیم نشده";
    const parts = [data.connected ? "ربات فعال" : "ربات هنوز راه‌اندازی نشده", data.bot?.username ? "@" + data.bot.username : "", webhook, data.accountLinked ? "حساب تلگرام پیوند شده" : "حساب تلگرام پیوند نشده"];
    if (status) status.textContent = parts.filter(Boolean).join(" · ");
    if (setup) setup.style.display = data.connected && data.webhook === "active" ? "none" : "inline-flex";
    if (open) {
      open.style.display = data.bot?.username ? "inline-flex" : "none";
      open.onclick = () => GenUIOpenTelegram(data.bot.username);
    }
    window.emaTelegramStatus = data;
  } catch (error) {
    if (status) status.textContent = "وضعیت اتصال دریافت نشد: " + (error?.message || "خطای نامشخص");
    if (setup) setup.style.display = "inline-flex";
    if (open) open.style.display = "none";
  }
}
function GenUIOpenTelegram(username) {
  const url = "https://t.me/" + String(username || "").replace(/^@/, "");
  if (url !== "https://t.me/") window.open(url, "_blank", "noopener");
}
async function setupTelegram() {
  if (!confirm("با راه‌اندازی، وبهوک ربات تلگرام ایما تنظیم و ربات برای پیام‌ها فعال می‌شود. ادامه می‌دهی؟")) return;
  const button = $("emaTelegramSetup");
  if (button) { button.disabled = true; button.textContent = "در حال راه‌اندازی…"; }
  try {
    const data = await telegramApi("setup", "POST");
    if (typeof window.toast === "function") window.toast(data.connected ? "ربات تلگرام ایما راه‌اندازی شد." : "راه‌اندازی کامل نشد.");
    await refreshTelegramStatus();
  } catch (error) {
    if (typeof window.toast === "function") window.toast("راه‌اندازی تلگرام ناموفق بود: " + (error?.message || "خطای نامشخص"));
  } finally {
    if (button) { button.disabled = false; button.textContent = "راه‌اندازی ربات"; }
  }
}
function renderPlugins() {
  const root = $("emaPluginsContent");
  if (!root) return;
  const otherConnectors = connectors.filter(item => item.id !== "telegram");
  root.innerHTML = '<div class="ema-core-head"><div><span class="tag">EMA CONNECTORS</span><h2>پلاگین‌ها و کانکتورها</h2><p>درگاه یکپارچه برای سرویس‌هایی که می‌توانند با ایما کار کنند.</p></div><span class="ema-core-status">اتصال امن · وضعیت واقعی</span></div>' +
    '<div class="ema-connector-grid">' + otherConnectors.map(item => '<article class="ema-connector-card"><div class="ema-connector-icon">' + esc(item.name.slice(0,1)) + '</div><div class="ema-connector-copy"><h3>' + esc(item.name) + '</h3><small>' + esc(item.kind) + '</small><p>' + esc(item.description) + '</p></div><div class="ema-connector-footer"><span class="ema-core-status pending">اتصال وب هنوز پیکربندی نشده</span><button class="btn secondary" type="button" disabled title="برای اتصال واقعی، OAuth و عملیات سمت سرور لازم است.">اتصال</button></div></article>').join("") +
    '<article class="ema-connector-card" id="emaTelegramCard"><div class="ema-connector-icon">✈</div><div class="ema-connector-copy"><h3>Telegram Bot</h3><small>پیام‌رسان و اعلان</small><p>ربات ایما برای گفت‌وگو، ساخت تصویر، اعلان‌ها و ارتباط امن با حساب ایما.</p></div><div class="ema-telegram-status" id="emaTelegramStatusText">در حال بررسی وضعیت ربات…</div><div class="ema-connector-footer"><button class="btn secondary" id="emaTelegramRefresh" type="button">بررسی اتصال</button><button class="btn" id="emaTelegramSetup" type="button">راه‌اندازی ربات</button><button class="btn secondary" id="emaTelegramOpen" type="button" style="display:none">باز کردن ربات</button></div></article></div>' +
    '<div class="ema-core-note"><b>نکته امنیتی</b><p>اتصال Gmail، GitHub، Canva و Higgsfield هنوز به راه‌اندازی OAuth و عملیات امن سمت سرور نیاز دارد؛ تا آن زمان متصل نشان داده نمی‌شوند. ربات تلگرام از سرویس امن موجود بررسی و در صورت داشتن مجوز مدیر و توکن سرور قابل راه‌اندازی است. هیچ رمز یا کلید API در مرورگر ذخیره نمی‌شود.</p></div>';
  $("emaTelegramRefresh")?.addEventListener("click", refreshTelegramStatus);
  $("emaTelegramSetup")?.addEventListener("click", setupTelegram);
  refreshTelegramStatus();
}

function boot() {
  document.querySelectorAll('#nav button[data-view="plus"]').forEach(button => button.addEventListener("click", () => setTimeout(loadPlus, 0)));
  document.querySelectorAll('#nav button[data-view="plugins"]').forEach(button => button.addEventListener("click", () => setTimeout(renderPlugins, 0)));
  const agents = $("agentsNav");
  if (agents) agents.addEventListener("click", () => setTimeout(() => {
    if (typeof window.emaOpenTool === "function") window.emaOpenTool("agent");
  }, 0));
  window.emaPlusLoad = loadPlus;
  window.emaPluginsLoad = renderPlugins;
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, {once:true});
else boot();
})();
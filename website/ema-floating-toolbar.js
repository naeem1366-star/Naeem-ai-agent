(() => {
"use strict";
const $ = id => document.getElementById(id);
const ownerKey = item => {
  const raw = String(item?.owned_by || item?.provider_name || item?.vendor || item?.provider || "").trim();
  if (!raw || /^(gisoo|netarz|ema)$/i.test(raw)) return "ema";
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, "-");
};
const ownerLabel = (key, item) => {
  if (key === "ema") return "مدل‌های ایما";
  const raw = String(item?.owned_by || item?.provider_name || item?.vendor || item?.provider || key);
  const known = {openai:"OpenAI",google:"Google",anthropic:"Anthropic",meta:"Meta",mistral:"Mistral",deepseek:"DeepSeek",groq:"Groq",zai:"Z.ai",xai:"xAI"};
  return known[key] || raw;
};
function boot() {
  const compose = document.querySelector(".compose");
  const toolbar = document.querySelector(".chat-media-toolbar");
  const controls = document.querySelector(".chat-controls");
  const mode = $("chatTaskMode"), model = $("chatTaskModel"), hint = $("chatTaskHint");
  const chatMode = $("chatModeSelect"), serviceNote = $("chatServiceNote");
  if (!compose || !toolbar || !controls || !mode || !model || !chatMode) return;
  if (toolbar.dataset.emaReady === "1") return;
  toolbar.dataset.emaReady = "1";
  toolbar.classList.add("ema-floating-toolbar");
  toolbar.setAttribute("aria-label", "نوار ابزار شناور ایما");

  const file = $("chatImage");
  const attach = compose.querySelector('button[title="پیوست تصویر"]');
  const mic = $("chatMicBtn");
  const prompt = $("prompt");
  const send = $("sendBtn");
  const newChat = controls.querySelector('button[onclick="newChat()"]');
  chatMode.closest("label")?.remove();
  serviceNote?.remove();

  const hiddenMode = document.createElement("span");
  hiddenMode.hidden = true;
  hiddenMode.appendChild(mode);

  const categoryRow = document.createElement("div");
  categoryRow.className = "ema-tool-categories";
  const categories = [
    ["chat","چت","✧"],["image","تصویر","▧"],["video","ویدئو","▸"],["music","موسیقی","♫"],["app","اپلیکیشن","⌘"]
  ];
  const categoryButtons = new Map();
  const providerLabel = document.createElement("label");
  providerLabel.className = "ema-picker-field";
  providerLabel.innerHTML = '<span>ارائه‌دهنده</span>';
  const provider = document.createElement("select");
  provider.id = "emaChatProvider";
  provider.className = "field ema-picker-select";
  providerLabel.appendChild(provider);
  const modelLabel = document.createElement("label");
  modelLabel.className = "ema-picker-field ema-model-field";
  modelLabel.innerHTML = '<span>مدل</span>';
  model.classList.add("ema-picker-select");
  modelLabel.appendChild(model);
  const liveLabel = document.createElement("label");
  liveLabel.className = "ema-picker-field ema-live-picker";
  liveLabel.innerHTML = '<span>حالت گفتگو</span>';
  liveLabel.appendChild(chatMode);
  const providerRow = document.createElement("div");
  providerRow.className = "ema-model-row";
  providerRow.append(providerLabel, modelLabel, liveLabel);
  const status = document.createElement("div");
  status.className = "ema-toolbar-hint";
  status.setAttribute("aria-live","polite");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "ema-toolbar-toggle";
  toggle.setAttribute("aria-expanded","false");
  toggle.innerHTML = '<span class="ema-toolbar-toggle-icon" aria-hidden="true">☷</span><span class="ema-toolbar-summary">تنظیمات ابزار · چت</span><span class="ema-toolbar-chevron" aria-hidden="true">⌃</span>';
  const panel = document.createElement("div");
  panel.className = "ema-toolbar-panel";
  panel.hidden = true;
  panel.append(categoryRow, providerRow, status);
  toolbar.replaceChildren(categoryRow, providerRow, status, hiddenMode);
  const summary = toggle.querySelector(".ema-toolbar-summary");
  function updateSummary() {
    const category = categories.find(item => item[0] === selectedMode())?.[1] || "چت";
    const providerName = provider.selectedOptions[0]?.textContent || "خودکار";
    const modelName = model.selectedOptions[0]?.textContent || "انتخاب مدل";
    summary.textContent = category + " · " + (selectedMode() === "chat" && provider.value === "auto" ? "خودکار" : providerName) + " · " + modelName.split(" · ")[0];
  }
  function setPanel(open) {
    panel.hidden = !open;
    toolbar.classList.toggle("ema-toolbar-open",open);
    toggle.setAttribute("aria-expanded",open ? "true" : "false");
    toggle.querySelector(".ema-toolbar-chevron").textContent = open ? "⌄" : "⌃";
  }
  toggle.addEventListener("click",() => setPanel(panel.hidden));

  categories.forEach(([value,label,icon]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ema-category-chip";
    button.dataset.category = value;
    button.innerHTML = '<span aria-hidden="true">'+icon+'</span><b>'+label+'</b>';
    button.addEventListener("click", () => {
      if (value === "app") {
        if (typeof window.emaOpenTool === "function") window.emaOpenTool("appbuilder");
        else document.querySelector('#nav button[data-view="hub"]')?.click();
        return;
      }
      mode.value = value;
      provider.value = value === "chat" ? "auto" : "all";
      syncCategory();
      mode.dispatchEvent(new Event("change",{bubbles:true}));
    });
    categoryButtons.set(value,button);
    categoryRow.appendChild(button);
  });

  function catalog() {
    try { return Array.isArray(chatTaskCatalog) ? chatTaskCatalog : []; }
    catch { return []; }
  }
  function selectedMode() { return mode.value || "chat"; }
  function syncCategory() {
    const current = selectedMode();
    categoryButtons.forEach((button,key) => {
      button.classList.toggle("active",key===current);
      button.setAttribute("aria-pressed",key===current?"true":"false");
    });
  }
  function providerOptions() {
    const rows = catalog();
    const currentMode = selectedMode();
    const owners = new Map();
    rows.forEach(item => {
      const key = ownerKey(item);
      if (!owners.has(key)) owners.set(key,item);
    });
    const previous = provider.value;
    provider.replaceChildren();
    if (currentMode === "chat") {
      const opt = new Option("خودکار · رایگان","auto");
      provider.add(opt);
    } else {
      provider.add(new Option("همهٔ ارائه‌دهندگان","all"));
    }
    [...owners.entries()].sort((a,b)=>ownerLabel(a[0],a[1]).localeCompare(ownerLabel(b[0],b[1]))).forEach(([key,item]) => {
      provider.add(new Option(ownerLabel(key,item),key));
    });
    const valid = [...provider.options].some(option=>option.value===previous);
    provider.value = valid ? previous : (currentMode==="chat"?"auto":"all");
  }
  function renderModels() {
    const rows = catalog();
    const currentMode = selectedMode();
    const filter = provider.value || (currentMode==="chat"?"auto":"all");
    const previous = model.value;
    model.replaceChildren();
    if (currentMode === "chat" && filter === "auto") {
      model.add(new Option("گفت‌وگوی خودکار ایما","auto"));
    }
    const visible = rows.filter(item => filter === "all" || ownerKey(item) === filter);
    visible.forEach(item => {
      const value = String(item.id || "");
      if (!value) return;
      let price = "";
      try {
        const estimate = typeof estimateTaskCredits === "function" ? estimateTaskCredits(item,{type:currentMode,prompt:""}) : 0;
        price = item.free === true ? " · رایگان" : estimate ? " · حدود "+estimate.toLocaleString("fa-IR")+" کردیت" : " · تعرفهٔ زنده";
      } catch {}
      model.add(new Option(String(item.name || item.display_name || item.id)+price,value));
    });
    if (!model.options.length) model.add(new Option("مدلی برای این فیلتر فعال نیست",""));
    const hasPrevious = [...model.options].some(option=>option.value===previous);
    model.value = hasPrevious ? previous : model.options[0].value;
    model.disabled = model.options.length===1 && !model.options[0].value;
    const count = visible.length;
    status.textContent = currentMode === "chat" && filter === "auto"
      ? "مسیر رایگان و خودکار ایما فعال است؛ انتخاب مدل پولی اختیاری است."
      : count ? count.toLocaleString("fa-IR")+" مدل سازگار در این فیلتر · هزینهٔ مدل پولی پیش از اجرا تأیید می‌شود."
      : "برای این دسته و ارائه‌دهنده، مدل قابل اجرا از سرور دریافت نشد.";
    if (hint) hint.textContent = status.textContent;
  }
  function syncProviderAndModels() {
    providerOptions();
    renderModels();
    syncCategory();
  }
  const originalRefresh = window.refreshChatTaskModels;
  if (typeof originalRefresh === "function" && !originalRefresh.__emaToolbarWrapped) {
    const wrapped = async function(...args) {
      const result = await originalRefresh.apply(this,args);
      syncProviderAndModels();
      return result;
    };
    wrapped.__emaToolbarWrapped = true;
    window.refreshChatTaskModels = wrapped;
  }
  provider.addEventListener("change",() => { renderModels(); updateSummary(); });
  model.addEventListener("change",updateSummary);
  mode.addEventListener("change",() => { syncProviderAndModels(); updateSummary(); });

  const actionRow = document.createElement("div");
  actionRow.className = "ema-compose-actions";
  if (file) actionRow.appendChild(file);
  if (attach) actionRow.appendChild(attach);
  if (mic) actionRow.appendChild(mic);
  if (prompt) actionRow.appendChild(prompt);
  if (send) actionRow.appendChild(send);
  compose.replaceChildren(toolbar,actionRow);

  const shortcuts = document.createElement("div");
  shortcuts.className = "ema-chat-shortcuts";
  const shortcutItems = [
    ["plus","✦","ایما پلاس"],
    ["hub","▦","ابزارها"],
    ["city","🚀","شهر جونیور"],
    ["settings","♧","امنیت"]
  ];
  shortcutItems.forEach(([view,icon,label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ema-shortcut";
    button.title = label;
    button.setAttribute("aria-label",label);
    button.innerHTML = '<span aria-hidden="true">'+icon+'</span><small>'+label+'</small>';
    button.addEventListener("click",()=>{
      if (view === "city") {
        window.location.assign(new URL("/city.html", window.location.origin).href);
        return;
      }
      document.querySelector('#nav button[data-view="'+view+'"]')?.click();
    });
    shortcuts.appendChild(button);
  });
  if (newChat) {
    newChat.classList.add("ema-new-chat");
    controls.appendChild(newChat);
  }
  controls.appendChild(shortcuts);

  if (mode.value === "auto") mode.value = "chat";
  syncProviderAndModels();
  updateSummary();
  setPanel(false);
  if (typeof window.refreshChatTaskModels === "function") {
    window.refreshChatTaskModels().catch(error => {
      console.warn("EMA floating toolbar model refresh failed",error);
      status.textContent = "فهرست مدل‌ها فعلاً در دسترس نیست؛ چت خودکار همچنان قابل انتخاب است.";
    });
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",boot,{once:true});
else boot();
})();
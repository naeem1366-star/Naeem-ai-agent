/* EMA Junior — isometric town map.
   Procedural SVG town (grass, roads, plots, park, river) with circular
   pins like a life-sim town view. Tapping a pin enters the real place
   through window.__emaJuniorCity.open, exactly like the city itself:
     home    -> open("homeInterior")
     venue   -> open("furnitureStore", { kind })
     friend  -> open("furnitureStore", { visit: friend })
   Friend data mirrors FRIENDS in city-sims.js (same names/levels/looks). */
(() => {
  "use strict";
  const fa = (n) => Number(n || 0).toLocaleString("fa-IR");

  const FRIENDS = [
    { name: "آوا", level: "big", desc: "خانهٔ بزرگ و پرتجهیزات با پیانو و آکواریوم", look: { scarf: 0xe85d75, top: 0xb84a5e, pants: 0x4a3b52 } },
    { name: "کیان", level: "medium", desc: "خانهٔ متوسط و مرتب", look: { top: 0x2e6da8, pants: 0x3c4652 } },
    { name: "مهتاب", level: "small", desc: "خانهٔ کوچک و ساده و صمیمی", look: { scarf: 0x2e9db8, top: 0x2e7d74, pants: 0x5b7d99 } },
    { name: "پارسا", level: "big", desc: "خانهٔ بزرگ با کتابخانه و کامپیوتر", look: { top: 0xe8734a, pants: 0x2b2f36 } },
    { name: "ترانه", level: "small", desc: "خانهٔ کم‌تجهیزات ولی پر از گل", look: { scarf: 0xf2b134, top: 0xd95f76, pants: 0x5b7d99 } },
  ];
  const hex = (n) => "#" + n.toString(16).padStart(6, "0");
  const stars = (level) => (level === "big" ? "★★★" : level === "medium" ? "★★" : "★");

  /* layout: 4x3 blocks between roads; two plots per block (park = one) */
  const CX = [86, 214, 386, 514, 686, 814, 986, 1114]; // plot centres x
  const CY = [92, 272, 442];                            // plot centres y
  const VENUE_STYLE = {
    municipality: { icon: "🏛️", label: "شهرداری", wall: "#f3ead2", roof: "#8a6a3a", sign: "#8a6a3a", h: 66, cols: 1 },
    library:      { icon: "📚", label: "کتابخانه", wall: "#eef0ea", roof: "#54758b", sign: "#54758b", h: 60, cols: 1 },
    school:       { icon: "🏫", label: "مدرسهٔ دانا", wall: "#fdf0d5", roof: "#e8734a", sign: "#e8734a", h: 62 },
    hospital:     { icon: "🏥", label: "بیمارستان", wall: "#f4f8f6", roof: "#3d9e8a", sign: "#2e9e7b", h: 72, cross: "#d64545" },
    bank:         { icon: "🏦", label: "بانک", wall: "#e8f2ef", roof: "#147d74", sign: "#147d74", h: 64, cols: 1 },
    pharmacy:     { icon: "💊", label: "داروخانه", wall: "#eef7ee", roof: "#2e9e5b", sign: "#2e9e5b", h: 56, cross: "#2e9e5b" },
    cafe:         { icon: "☕", label: "کافه", wall: "#f7ecdc", roof: "#8a4b2a", sign: "#8a4b2a", h: 54, awning: "#c96f4a" },
    market:       { icon: "🧺", label: "بازارچه", wall: "#fbf0da", roof: "#c96f2e", sign: "#c96f2e", h: 54, awning: "#e0a458", stall: 1 },
    gym:          { icon: "💪", label: "باشگاه", wall: "#f2eee6", roof: "#e8734a", sign: "#d95f36", h: 60 },
    garage:       { icon: "🔧", label: "تعمیرگاه", wall: "#e8edf1", roof: "#3c5a78", sign: "#3c5a78", h: 52, door2: 1 },
    icecream:     { icon: "🍦", label: "بستنی‌فروشی", wall: "#fff2f5", roof: "#e85d75", sign: "#e85d75", h: 54, awning: "#f2a0b0" },
    shop:         { icon: "🛍️", label: "فروشگاه", wall: "#eef3f6", roof: "#246a83", sign: "#246a83", h: 64, awning: "#3d9db8" },
  };
  const HOUSE_STYLE = [
    { wall: "#fdf6e3", roof: "#c0392b" }, { wall: "#e8f2fb", roof: "#2e6da8" },
    { wall: "#fdf0ec", roof: "#8a4b2a" }, { wall: "#eef7e8", roof: "#3d7d49" },
    { wall: "#f6ecfb", roof: "#6c4a9e" }, { wall: "#fff7e0", roof: "#d98a1f" },
  ];
  // [col,row] -> items; kind: venue|home|friend|empty|locked
  const BLOCKS = [
    [["venue", "municipality"], ["venue", "library"]],
    [["venue", "school"], ["venue", "hospital"]],
    [["venue", "bank"], ["venue", "pharmacy"]],
    [["locked"], ["empty"]],
    [["venue", "cafe"], ["venue", "market"]],
    [["home"], ["friend", 0]],
    [["friend", 1], ["friend", 2]],
    [["venue", "gym"], ["venue", "garage"]],
    null, // park
    [["friend", 3], ["friend", 4]],
    [["venue", "icecream"], ["venue", "shop"]],
    [["empty"], ["locked"]],
  ];
  const items = [];
  BLOCKS.forEach((block, bi) => {
    if (!block) return;
    const row = Math.floor(bi / 4), col = bi % 4;
    block.forEach(([kind, arg], i) => {
      items.push({ kind, arg, x: CX[col * 2 + i], y: CY[row], n: items.length });
    });
  });

  /* ---------- procedural SVG ---------- */
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const shade = (c, f) => {
    const n = parseInt(c.slice(1), 16);
    const r = Math.min(255, Math.round((n >> 16) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
    return `rgb(${r},${g},${b})`;
  };
  const tree = (x, y, s = 1, kind = "round") => {
    if (kind === "pine") return `<g><rect x="${x - 2 * s}" y="${y - 8 * s}" width="${4 * s}" height="${9 * s}" fill="#6b4a2f"/>
      <polygon points="${x},${y - 46 * s} ${x - 13 * s},${y - 18 * s} ${x + 13 * s},${y - 18 * s}" fill="#2e6b3e"/>
      <polygon points="${x},${y - 36 * s} ${x - 16 * s},${y - 6 * s} ${x + 16 * s},${y - 6 * s}" fill="#35784a"/></g>`;
    if (kind === "palm") return `<g stroke="#3d8a4f" stroke-width="${3.4 * s}" fill="none" stroke-linecap="round">
      <path d="M${x} ${y} Q${x + 3 * s} ${y - 20 * s} ${x + 7 * s} ${y - 32 * s}" stroke="#8a6a45"/>
      ${[-24, -12, 0, 14, 26].map((d) => `<path d="M${x + 7 * s} ${y - 32 * s} Q${x + (7 + d) * s} ${y - 42 * s} ${x + (7 + d * 1.5) * s} ${y - 30 * s}"/>`).join("")}</g>`;
    const cols = kind === "autumn" ? ["#e08a3c", "#d96f2e", "#eaa84f"] : kind === "blossom" ? ["#f4b8c9", "#efa3ba", "#f8cdd9"] : ["#4c9a52", "#3d8a45", "#5cab60"];
    return `<g><rect x="${x - 2.2 * s}" y="${y - 12 * s}" width="${4.4 * s}" height="${13 * s}" fill="#6b4a2f"/>
      <circle cx="${x - 9 * s}" cy="${y - 20 * s}" r="${11 * s}" fill="${cols[1]}"/>
      <circle cx="${x + 9 * s}" cy="${y - 21 * s}" r="${10 * s}" fill="${cols[2]}"/>
      <circle cx="${x}" cy="${y - 30 * s}" r="${13 * s}" fill="${cols[0]}"/>
      <circle cx="${x - 4 * s}" cy="${y - 34 * s}" r="${5 * s}" fill="#ffffff" opacity=".22"/></g>`;
  };
  const flowers = (x, y, w) => Array.from({ length: 7 }, (_, i) =>
    `<circle cx="${x + (i * w) / 6 + rnd() * 4 - 2}" cy="${y + rnd() * 5}" r="2.4" fill="${["#e85d75", "#f2c94c", "#ffffff", "#b45ce0"][i % 4]}"/>`).join("");
  const fence = (x, y, w) => `<g stroke="#f5f0e2" stroke-width="2.4">${Array.from({ length: Math.floor(w / 11) }, (_, i) =>
    `<line x1="${x + i * 11}" y1="${y}" x2="${x + i * 11}" y2="${y - 9}"/>`).join("")}<line x1="${x - 3}" y1="${y - 5}" x2="${x + w}" y2="${y - 5}"/></g>`;
  const windows = (x, y, cols, rows, dx = 17, dy = 17, w = 10, h = 12) => {
    let s = "";
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
      s += `<rect x="${x + c * dx}" y="${y + r * dy}" width="${w}" height="${h}" rx="1.5" fill="${rnd() > .3 ? "#bfe0f2" : "#ffe9a8"}" stroke="#00000022"/>`;
    return s;
  };
  // isometric box: front face + right side + roof slab
  const box = (cx, base, w, h, wall, roof, depth = 15) => {
    const x = cx - w / 2, top = base - h, dx = depth, dy = -depth * .62;
    return `<polygon points="${x + w},${top} ${x + w + dx},${top + dy} ${x + w + dx},${base + dy} ${x + w},${base}" fill="${shade(wall, .78)}"/>
      <rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}"/>
      <polygon points="${x - 3},${top} ${x + w + 3},${top} ${x + w + dx + 3},${top + dy} ${x + dx - 3},${top + dy}" fill="${roof}"/>
      <polygon points="${x - 3},${top} ${x + w + 3},${top} ${x + w + 3},${top + 4} ${x - 3},${top + 4}" fill="${shade(roof, .82)}"/>`;
  };
  const house = (it, st) => {
    const { x, y } = it, base = y + 36, w = 74, h = 42, top = base - h, dx = 15, dy = -9;
    return `${box(x, base, w, h, st.wall, st.wall, dx)}
      <polygon points="${x - w / 2 - 5},${top} ${x},${top - 27} ${x + w / 2 + 5},${top}" fill="${st.roof}"/>
      <polygon points="${x},${top - 27} ${x + w / 2 + 5},${top} ${x + w / 2 + dx + 5},${top + dy} ${x + dx},${top - 27 + dy}" fill="${shade(st.roof, .8)}"/>
      <rect x="${x + 18}" y="${top - 26}" width="8" height="15" fill="#9a8a7a"/>
      <rect x="${x - 7}" y="${base - 24}" width="14" height="24" rx="6" fill="#6b4a2f"/>
      <circle cx="${x + 3.5}" cy="${base - 12}" r="1.8" fill="#f2c94c"/>
      ${windows(x - 30, top + 9, 2, 1, 17, 17, 11, 13)}${windows(x + 13, top + 9, 1, 1, 17, 17, 11, 13)}
      <polygon points="${x - 6},${base} ${x + 6},${base} ${x + 10},${y + 58} ${x - 10},${y + 58}" fill="#e6ddc8"/>
      ${fence(x - 52, y + 56, 40)}${fence(x + 14, y + 56, 40)}
      ${flowers(x - 48, y + 44, 34)}${flowers(x + 16, y + 44, 30)}`;
  };
  const awning = (x, y, w, c) => `<g>${Array.from({ length: 6 }, (_, i) =>
    `<polygon points="${x + (i * w) / 6},${y} ${x + ((i + 1) * w) / 6},${y} ${x + ((i + 1) * w) / 6 + 3},${y + 10} ${x + (i * w) / 6 + 3},${y + 10}" fill="${i % 2 ? "#ffffff" : c}"/>`).join("")}</g>`;
  const stall = (x, y) => `<g>
      <rect x="${x - 26}" y="${y}" width="52" height="17" rx="2" fill="#8a5a33"/>
      ${[-19, -7, 5, 17].map((d, i) => `<circle cx="${x + d}" cy="${y + 2}" r="5.5" fill="${["#e8452e", "#f28c28", "#7ac74f", "#e85d75"][i]}"/><circle cx="${x + d + 4}" cy="${y - 3}" r="4.5" fill="${["#f2c94c", "#e8452e", "#a8d94f", "#f28c28"][i]}"/>`).join("")}
      <circle cx="${x + 33}" cy="${y - 8}" r="5.5" fill="#f2c49b"/><path d="M${x + 27} ${y + 14} v-13 a6 6 0 0 1 12 0 v13 z" fill="#2e7d74"/>
      <line x1="${x - 27}" y1="${y - 24}" x2="${x - 27}" y2="${y + 16}" stroke="#6b4a2f" stroke-width="3"/>
      <line x1="${x + 27}" y1="${y - 24}" x2="${x + 27}" y2="${y + 16}" stroke="#6b4a2f" stroke-width="3"/>
      ${awning(x - 31, y - 30, 62, "#37424a")}
      <rect x="${x - 38}" y="${y + 8}" width="11" height="10" fill="#b98a4f"/><rect x="${x + 40}" y="${y + 8}" width="11" height="10" fill="#a67c44"/></g>`;
  const venue = (it, st) => {
    const { x, y } = it, base = y + 38, w = 86, top = base - st.h;
    let s = box(x, base, w, st.h, st.wall, st.roof);
    s += `<rect x="${x - w / 2 + 5}" y="${top + 6}" width="${w - 10}" height="11" rx="3" fill="${st.sign}"/>`;
    if (st.cols) s += [-30, -10, 10, 30].map((d) => `<rect x="${x + d - 2.5}" y="${top + 20}" width="5" height="${st.h - 20}" fill="#ffffff" opacity=".85"/>`).join("");
    if (st.cross) s += `<g fill="${st.cross}"><rect x="${x - 3}" y="${top - 17}" width="6" height="17"/><rect x="${x - 8}" y="${top - 12}" width="16" height="6"/></g>`;
    s += windows(x - 34, top + 23, 2, Math.max(1, Math.floor((st.h - 30) / 18)), 18, 18, 11, 12);
    s += windows(x + 14, top + 23, 2, Math.max(1, Math.floor((st.h - 30) / 18)), 18, 18, 11, 12);
    if (st.door2) s += `<rect x="${x - 15}" y="${base - 27}" width="30" height="27" fill="#5b7d99"/><line x1="${x - 15}" y1="${base - 18}" x2="${x + 15}" y2="${base - 18}" stroke="#42586b" stroke-width="2"/><line x1="${x - 15}" y1="${base - 9}" x2="${x + 15}" y2="${base - 9}" stroke="#42586b" stroke-width="2"/>`;
    else s += `<rect x="${x - 8}" y="${base - 25}" width="16" height="25" rx="3" fill="#42586b"/>`;
    if (st.awning) s += awning(x - 30, base - 30, 60, st.awning);
    s += `<polygon points="${x - 8},${base} ${x + 8},${base} ${x + 12},${y + 58} ${x - 12},${y + 58}" fill="#ddd5c2"/>`;
    if (st.stall) s += stall(x - 8, y + 46);
    return s;
  };
  const emptyLot = (it, locked) => {
    const { x, y } = it;
    let s = `<rect x="${x - 54}" y="${y - 56}" width="108" height="114" rx="8" fill="${locked ? "#6da34a" : "#8fbf5f"}" stroke="${locked ? "#4c7a34" : "#ffffff"}" stroke-width="2" ${locked ? "" : 'stroke-dasharray="7 6"'} opacity=".9"/>`;
    s += tree(x - 34, y + 34, .95, locked ? "pine" : "autumn") + tree(x + 36, y + 40, .8, locked ? "round" : "blossom");
    if (locked) s += fence(x - 52, y + 56, 104);
    else s += `<g><rect x="${x - 3}" y="${y + 18}" width="6" height="26" fill="#6b4a2f"/><rect x="${x - 21}" y="${y - 2}" width="42" height="24" rx="3" fill="#fff7e0" stroke="#c96f2e" stroke-width="2.5"/><text x="${x}" y="${y + 14}" text-anchor="middle" font-size="13" font-weight="800" fill="#a85a1e">زمین</text></g>${flowers(x - 44, y + 48, 80)}`;
    return s;
  };
  const park = () => `<g>
    <path d="M8 470 Q60 428 128 442 Q196 456 188 492 Q180 524 96 526 Q18 526 8 470Z" fill="#e8dcc0"/>
    <path d="M14 476 Q58 434 126 446 Q190 458 184 494 Q176 522 96 523 Q24 522 14 476Z" fill="url(#tmWater)"/>
    <ellipse cx="70" cy="478" rx="26" ry="6" fill="#ffffff" opacity=".35"/><ellipse cx="132" cy="496" rx="18" ry="4.5" fill="#ffffff" opacity=".3"/>
    <g><path d="M104 512 Q140 478 178 508" stroke="#8a5a33" stroke-width="11" fill="none" stroke-linecap="round"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<line x1="${112 + i * 12}" y1="${503 - Math.sin(i / 5 * Math.PI) * 16}" x2="${112 + i * 12}" y2="${512 - Math.sin(i / 5 * Math.PI) * 16}" stroke="#6b4a2f" stroke-width="3"/>`).join("")}
    <path d="M104 503 Q140 469 178 499" stroke="#6b4a2f" stroke-width="3.4" fill="none"/></g>
    <path d="M196 402 Q170 440 196 478 Q214 506 252 512" stroke="#e8dcc0" stroke-width="13" fill="none" stroke-linecap="round"/>
    ${[0, 1, 2].map((r) => [0, 1].map((c) => `<g><rect x="${196 + c * 34}" y="${428 + r * 26}" width="28" height="20" rx="3" fill="#8a6238" stroke="#6b4a2f" stroke-width="1.6"/>${[0, 1, 2].map((i) => `<circle cx="${203 + c * 34 + i * 8}" cy="${436 + r * 26}" r="4" fill="#5cab60"/><circle cx="${206 + c * 34 + i * 8}" cy="${442 + r * 26}" r="3.4" fill="#4c9a52"/>`).join("")}</g>`).join("")).join("")}
    <g>${box(52, 446, 62, 40, "#b03a30", "#4a4f57", 13)}
      <rect x="40" y="418" width="24" height="28" fill="#8e2f27"/><line x1="40" y1="418" x2="64" y2="446" stroke="#f5f0e2" stroke-width="3"/><line x1="64" y1="418" x2="40" y2="446" stroke="#f5f0e2" stroke-width="3"/>
      <rect x="70" y="424" width="13" height="13" fill="#ffe9a8" stroke="#7a2820"/></g>
    <g><ellipse cx="112" cy="404" rx="17" ry="6" fill="#e8f0e8"/><rect x="95" y="404" width="34" height="30" fill="#2e7d5b"/><path d="M95 414 h34 M95 424 h34" stroke="#e8f0e8" stroke-width="3.4"/><ellipse cx="112" cy="434" rx="17" ry="5" fill="#256b4e"/>
      <ellipse cx="146" cy="408" rx="14" ry="5" fill="#e8f0e8"/><rect x="132" y="408" width="28" height="25" fill="#35784a"/><path d="M132 417 h28 M132 426 h28" stroke="#e8f0e8" stroke-width="3"/></g>
    <g><polygon points="84,458 104,458 99,468 88,468" fill="#3d8a45"/><circle cx="93" cy="471" r="4" fill="#333"/><line x1="103" y1="460" x2="112" y2="454" stroke="#6b4a2f" stroke-width="3"/><circle cx="92" cy="455" r="6" fill="#7ac74f"/><circle cx="99" cy="453" r="5" fill="#5cab60"/>
      <ellipse cx="122" cy="464" rx="8" ry="10" fill="#c9a86a"/><ellipse cx="136" cy="466" rx="7" ry="9" fill="#b98a4f"/></g>
    ${tree(24, 420, .9, "blossom")}${tree(176, 420, .85, "autumn")}${tree(252, 414, .9, "pine")}
    ${flowers(14, 452, 40)}
    <text x="208" y="412" text-anchor="middle" font-size="14" font-weight="900" fill="#1e5c33" stroke="#ffffff" stroke-width="3.4" paint-order="stroke">🌳 پارک و باغ شهر</text>
  </g>`;
  const car = (x, y, c, rot = 0) => `<g transform="rotate(${rot} ${x} ${y})">
    <rect x="${x - 24}" y="${y - 11}" width="48" height="22" rx="9" fill="${c}"/>
    <rect x="${x - 12}" y="${y - 8}" width="22" height="16" rx="5" fill="#bfe0f2"/>
    <circle cx="${x - 15}" cy="${y + 10}" r="5" fill="#23262b"/><circle cx="${x + 15}" cy="${y + 10}" r="5" fill="#23262b"/>
    <circle cx="${x + 22}" cy="${y - 5}" r="2.6" fill="#ffe9a8"/></g>`;
  const road = () => {
    const H = [182, 362], V = [300, 600, 900];
    let s = "";
    for (const y of H) s += `<line x1="-10" y1="${y}" x2="1210" y2="${y}" stroke="#d8dcda" stroke-width="68"/>
      <line x1="-10" y1="${y}" x2="1210" y2="${y}" stroke="#585d63" stroke-width="50"/>`;
    for (const x of V) s += `<line x1="${x}" y1="-10" x2="${x}" y2="550" stroke="#d8dcda" stroke-width="68"/>
      <line x1="${x}" y1="-10" x2="${x}" y2="550" stroke="#585d63" stroke-width="50"/>`;
    for (const y of H) for (const o of [-21, 21]) s += `<line x1="-10" y1="${y + o}" x2="1210" y2="${y + o}" stroke="#f5f5f0" stroke-width="2.4"/>`;
    for (const x of V) for (const o of [-21, 21]) s += `<line x1="${x + o}" y1="-10" x2="${x + o}" y2="550" stroke="#f5f5f0" stroke-width="2.4"/>`;
    for (const y of H) s += `<line x1="-10" y1="${y}" x2="1210" y2="${y}" stroke="#f2c94c" stroke-width="3" stroke-dasharray="22 18"/>`;
    for (const x of V) s += `<line x1="${x}" y1="-10" x2="${x}" y2="550" stroke="#f2c94c" stroke-width="3" stroke-dasharray="22 18"/>`;
    // crosswalks at every intersection
    for (const x of V) for (const y of H) {
      for (const sx of [-44, 44]) for (let i = 0; i < 5; i++)
        s += `<rect x="${x + sx - 7}" y="${y - 20 + i * 9}" width="14" height="5" fill="#ffffff" opacity=".9"/>`;
      for (const sy of [-44, 44]) for (let i = 0; i < 5; i++)
        s += `<rect x="${x - 20 + i * 9}" y="${y + sy - 7}" width="5" height="14" fill="#ffffff" opacity=".9"/>`;
      s += `<circle cx="${x - 38}" cy="${y - 38}" r="3.4" fill="#37424a"/><circle cx="${x - 38}" cy="${y - 42}" r="4.6" fill="#ffe9a8"/>`;
    }
    return s;
  };
  function svg() {
    seed = 7;
    let speck = "";
    for (let i = 0; i < 240; i++) speck += `<circle cx="${rnd() * 1200}" cy="${rnd() * 540}" r="${1 + rnd() * 2}" fill="${rnd() > .5 ? "#ffffff" : "#2e6b3e"}" opacity=".13"/>`;
    let plots = "", buildings = "";
    for (const it of items) {
      plots += `<rect x="${it.x - 58}" y="${it.y - 60}" width="116" height="120" rx="10" fill="${it.kind === "venue" ? "#a8c686" : "#93c263"}" stroke="#ffffff55" stroke-width="2"/>`;
      if (it.kind === "venue") buildings += venue(it, VENUE_STYLE[it.arg]);
      else if (it.kind === "home" || it.kind === "friend")
        buildings += house(it, HOUSE_STYLE[it.n % HOUSE_STYLE.length]) +
          tree(it.x - 46, it.y + 30, .8, ["round", "blossom", "pine", "autumn"][it.n % 4]);
      else buildings += emptyLot(it, it.kind === "locked");
    }
    const streetTrees = [[262, 60, "pine"], [338, 120, "blossom"], [562, 60, "round"], [638, 130, "autumn"],
      [862, 66, "pine"], [938, 124, "round"], [262, 300, "autumn"], [338, 238, "round"], [562, 306, "blossom"],
      [638, 240, "pine"], [862, 300, "round"], [938, 242, "blossom"], [262, 486, "round"], [562, 486, "pine"],
      [862, 486, "autumn"], [1168, 250, "palm"], [30, 250, "pine"], [1168, 60, "round"], [30, 60, "autumn"]]
      .map(([x, y, k]) => tree(x, y, .78, k)).join("");
    return `<svg class="tmSvg" viewBox="0 0 1200 540" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="tmGrass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8fce5e"/><stop offset="1" stop-color="#6db34a"/></linearGradient>
        <linearGradient id="tmWater" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#5fc3e8"/><stop offset="1" stop-color="#2e8fc4"/></linearGradient>
        <pattern id="tmMow" width="90" height="90" patternTransform="rotate(24)" patternUnits="userSpaceOnUse">
          <rect width="45" height="90" fill="#ffffff" opacity=".07"/></pattern>
      </defs>
      <rect width="1200" height="540" fill="url(#tmGrass)"/>
      <rect width="1200" height="540" fill="url(#tmMow)"/>${speck}
      ${road()}${plots}${park()}${buildings}${streetTrees}
      ${car(470, 170, "#d64545")}${car(800, 374, "#2e6da8")}${car(612, 262, "#f2b134", 90)}${car(1050, 170, "#7ac74f")}
      <path d="M0 522 Q150 506 320 520 T640 518 T960 522 T1200 514 L1200 540 L0 540Z" fill="#e8d9ae"/>
      <path d="M0 530 Q150 516 320 528 T640 526 T960 530 T1200 522 L1200 540 L0 540Z" fill="url(#tmWater)"/>
      <g><path d="M588 540 Q620 500 652 540" stroke="#a85a3a" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M588 531 Q620 491 652 531" stroke="#7a3a24" stroke-width="3.4" fill="none"/>
      ${[0, 1, 2, 3, 4].map((i) => `<line x1="${596 + i * 12}" y1="${532 - Math.sin(i / 4 * Math.PI) * 22}" x2="${596 + i * 12}" y2="${524 - Math.sin(i / 4 * Math.PI) * 22}" stroke="#7a3a24" stroke-width="3"/>`).join("")}</g>
      <text x="760" y="534" font-size="12" font-weight="800" fill="#ffffff" opacity=".9">رودخانهٔ شهر</text>
    </svg>`;
  }

  /* ---------- DOM ---------- */
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const fab = el("button", "", "🗺️");
  fab.id = "emaTownMapBtn"; fab.type = "button";
  fab.title = "نقشهٔ شهر"; fab.setAttribute("aria-label", "نقشهٔ شهر");
  fab.dataset.pin = "open-map"; fab.hidden = true;

  const root = el("section", "");
  root.id = "emaTownMap"; root.hidden = true;
  root.dataset.map = "ema-junior-town"; root.dataset.open = "0";
  root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "نقشهٔ شهر ایما جونیور");
  root.innerHTML = svg();

  const top = el("div", "tmTop");
  const credits = el("span", "tmCredits");
  credits.innerHTML = "<i>🪙</i><b>…</b>";
  const closeX = el("button", "tmClose", "✕");
  closeX.type = "button"; closeX.title = "بستن نقشه"; closeX.setAttribute("aria-label", "بستن نقشه");
  closeX.dataset.pin = "close";
  const level = el("span", "tmLevel", "⭐");
  level.title = "شهر ایما جونیور";
  top.append(el("span", "tmTitle", "🗺️ نقشهٔ شهر"), level, credits, closeX);

  const toastEl = el("div", "tmToast");
  toastEl.setAttribute("role", "status");
  /* small animated notifications, queued so they never stack */
  const toastQueue = [];
  let toastBusy = false;
  const toast = (msg) => {
    if (toastQueue[toastQueue.length - 1] !== msg) toastQueue.push(msg);
    if (toastBusy) return;
    toastBusy = true;
    const next = () => {
      const m = toastQueue.shift();
      if (!m) { toastBusy = false; return; }
      toastEl.textContent = m;
      toastEl.classList.remove("show"); void toastEl.offsetWidth;
      toastEl.classList.add("show");
      setTimeout(() => {
        toastEl.classList.remove("show");
        setTimeout(next, 260);
      }, 2600);
    };
    next();
  };

  const bar = el("nav", "tmBar");
  bar.setAttribute("aria-label", "دکمه‌های نقشه");
  const barBtn = (cls, icon, label, fn) => {
    const b = el("button", cls, icon);
    b.type = "button"; b.title = label; b.setAttribute("aria-label", label);
    b.dataset.pin = cls.slice(1).toLowerCase();
    b.onclick = fn; bar.append(b); return b;
  };

  const friendsRow = el("div", "tmFriends");
  friendsRow.hidden = true;

  function refreshCredits() {
    const w = window.emaJuniorLocalCredits;
    credits.querySelector("b").textContent = w?.get ? fa(w.get()) : "—";
    credits.title = "کردیت محلی";
  }
  function closeMap() {
    root.hidden = true; root.dataset.open = "0";
    friendsRow.hidden = true; syncFab();
  }
  function openMap() {
    refreshCredits();
    root.hidden = false; root.dataset.open = "1";
    syncFab();
  }
  function go(openArgs) {
    closeMap();
    const city = window.__emaJuniorCity;
    if (city?.open) city.open(...openArgs);
    else toast("شهر هنوز آماده نیست؛ چند لحظه بعد دوباره امتحان کن 🌟");
  }
  const goHome = () => go(["homeInterior"]);
  const goVenue = (kind) => go(["furnitureStore", { kind }]);
  const goFriend = (f) => {
    try {
      const known = JSON.parse(localStorage.getItem("ema.junior.friends.v1") || "[]");
      if (!known.includes(f.name)) {
        known.push(f.name);
        localStorage.setItem("ema.junior.friends.v1", JSON.stringify(known));
      }
    } catch { /* private mode */ }
    go(["furnitureStore", { visit: f }]);
  };

  for (const it of items) {
    const pin = el("button", "tmPin");
    pin.type = "button";
    pin.dataset.kind = it.kind;
    pin.style.left = (it.x / 12) + "%";
    pin.style.top = ((it.y - 58) / 5.4) + "%";
    const bubble = el("span", "tmBubble");
    const label = el("span", "tmLabel");
    if (it.kind === "home") {
      pin.dataset.pin = "home"; bubble.textContent = "🏠"; label.textContent = "خانهٔ من";
      bubble.append(el("span", "tmStar", "★"));
      pin.setAttribute("aria-label", "خانهٔ من");
      pin.onclick = goHome;
    } else if (it.kind === "friend") {
      const f = FRIENDS[it.arg];
      pin.dataset.pin = "friend-" + f.name; pin.dataset.friend = f.name; pin.dataset.level = f.level;
      bubble.textContent = f.name[0];
      bubble.style.background = `radial-gradient(circle at 35% 30%, ${shade(hex(f.look.top), 1.35)}, ${hex(f.look.top)})`;
      bubble.append(el("span", "tmStar", stars(f.level)));
      label.textContent = "خانهٔ " + f.name;
      pin.title = f.desc;
      pin.setAttribute("aria-label", "سر زدن به خانهٔ " + f.name);
      pin.onclick = () => goFriend(f);
    } else if (it.kind === "venue") {
      const st = VENUE_STYLE[it.arg];
      pin.dataset.pin = "venue-" + it.arg; pin.dataset.venue = it.arg;
      bubble.textContent = st.icon; label.textContent = st.label;
      pin.setAttribute("aria-label", "رفتن به " + st.label);
      pin.onclick = () => goVenue(it.arg);
    } else if (it.kind === "empty") {
      pin.dataset.pin = "empty-" + it.n;
      bubble.textContent = "+🏠"; label.textContent = "زمین خالی";
      pin.setAttribute("aria-label", "زمین خالی");
      pin.onclick = () => toast("زمین خالی 🌱 با کردیت و رشد در شهر باز می‌شود");
    } else {
      pin.dataset.pin = "locked-" + it.n;
      bubble.textContent = "🔒"; label.textContent = "قفل";
      pin.setAttribute("aria-label", "زمین قفل");
      pin.onclick = () => toast("این زمین قفل است 🔒 با رشد در شهر باز می‌شود");
    }
    pin.append(bubble, label);
    root.append(pin);
  }

  for (const f of FRIENDS) {
    const b = el("button", "", "🏠 " + f.name);
    b.type = "button";
    b.style.background = hex(f.look.top);
    b.dataset.pin = "friend-chip-" + f.name;
    b.onclick = () => goFriend(f);
    friendsRow.append(b);
  }
  barBtn("bHome", "🏠", "خانهٔ من", goHome);
  barBtn("bFriends", "👥", "دوستان", () => {
    friendsRow.hidden = !friendsRow.hidden;
    if (!friendsRow.hidden) {
      root.querySelectorAll('.tmPin[data-kind="friend"]').forEach((p) => {
        p.classList.remove("tmPulse"); void p.offsetWidth; p.classList.add("tmPulse");
      });
      toast("روی پین خانهٔ دوستت بزن تا بهش سر بزنی 👥");
    }
  });
  barBtn("bShop", "🛒", "فروشگاه", () => goVenue("shop"));
  barBtn("bClose", "✕", "بستن نقشه و برگشت به شهر", closeMap);
  closeX.onclick = closeMap;
  fab.onclick = openMap;
  root.append(top, toastEl, friendsRow, bar);
  document.body.append(fab, root);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) closeMap(); });

  /* FAB only in the city: hidden while a Sims scene / dialog is open */
  function syncFab() {
    const busy = !root.hidden || document.querySelector(".simsRoot") ||
      document.getElementById("popup")?.open;
    if (fab.hidden !== !!busy) fab.hidden = !!busy; // guard: no observer loop
  }
  new MutationObserver(syncFab).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "hidden"] });
  setInterval(syncFab, 900);
  syncFab();
  try { window.emaJuniorLocalCredits?.onChange?.(refreshCredits); } catch { /* wallet absent */ }

  window.__emaTownMap = { open: openMap, close: closeMap, root, fab };
})();

// xSonomy catalogue — client-side search / filter / render over generated JSON.
// Product cards and category-specific filters over the published catalogue.
// Cards link to static per-product pages. Row keys come from the Supabase `specs` JSONB
// plus the taxonomy fields the generator attaches.

// UAV filters come from the shared taxonomy (taxonomy_facets / taxonomy_options in
// Supabase), attached to each row by the generator. Ordered by how much of the
// catalogue each facet actually covers. Domain is deliberately absent — it is ~98%
// "Aerial" on this page, so it filters nothing; it still shows on product pages.
// Dual-use is a single toggle at the foot of the sidebar, not a group (35 products).
const UAV_CFG = {
  search: ["Name", "Company", "Summary", "Subtype"],
  // Country and Role are not taxonomy facets, so they sit above the block. Everything
  // from Weight / class down follows the taxonomy sheet's own facet order, with Status
  // last. Regulatory marks are not a group of their own — they are 4 of the 11 options
  // inside Weight / class, as in the sheet.
  selects: [
    "Country",
    "UAV · Role",
    "Taxonomy · Weight / class",
    "Taxonomy · Airframe / lift type",
    "Taxonomy · Domain",
    "Taxonomy · Control / autonomy level",
    "Taxonomy · Range / endurance",
    "Taxonomy · Mission / use case – civil",
    "Taxonomy · Mission / use case – military",
    "Taxonomy · Propulsion",
    "Taxonomy · Speed regime",
    "Taxonomy · Signature / detectability",
    "Taxonomy · Threat vector",
    "Taxonomy · Origin / supply chain",
    "Taxonomy · Strike depth / operational role",
    "Status",
  ],
  ranges: [],
  dualUseField: "Taxonomy · Mission / use case – dual-use / improvised",
  // Status is the one opt-OUT group: every bucket starts ticked and unticking one hides
  // those products, so the boxes read as "what is on the page". These two start unticked.
  statusField: "Status",
  statusOffByDefault: ["Cancelled", "Discontinued"],
};

// Sensor subcategory tabs (shown in the sidebar). Each is its own page with its own
// filters. Only fields that exist in the data render — more appear automatically as
// the schema is filled in.
// Sensor subcategory tabs — each its own page with shared + category-specific filters,
// wired to the spec field names. Empty fields auto-hide until populated.
const SHARED_SEL = ["Use class", "Sensor · Active/Passive", "Sensor · All-weather / day-night", "Sensor · Mounting", "Sensor · Output data", "Sensor · Price band", "Country", "Subtype"];
const RADAR_CFG = { search:["Name","Company","Summary","Subtype"], selects:["Use class","Radar · Type","Radar · Band","Radar · Coverage","Radar · Scan type","Radar · Micro-Doppler","Sensor · Active/Passive","Sensor · All-weather / day-night","Sensor · Mounting","Sensor · Price band","Country"], ranges:["Radar · Detection range (km)","Sensor · Detection range (km)"] };
const RADAR_CARDS = [["Radar · Detection range (km)","Detection range"," km"],["Radar · Band","Band"],["Radar · Coverage","Coverage"],["Radar · Scan type","Scan type"]];
const EOIR_CFG = { search:["Name","Company","Summary","Subtype"], selects:["Use class","EO/IR · Spectral band","EO/IR · Cooled/uncooled","EO/IR · Stabilisation","EO/IR · AI classification / TWS","Sensor · Active/Passive","Sensor · All-weather / day-night","Sensor · Mounting","Sensor · Price band","Country"], ranges:["Sensor · Detection range (km)"] };
const EOIR_CARDS = [["EO/IR · DRI ranges","DRI ranges"],["EO/IR · Spectral band","Spectral band"],["EO/IR · Resolution (px)","Resolution"],["EO/IR · FoV / focal length","FoV / focal length"]];
const ACOUSTIC_CFG = { search:["Name","Company","Summary","Subtype"], selects:["Use class","Acoustic · Type","Acoustic · Coverage","Acoustic · Localisation mode","Sensor · Active/Passive","Sensor · All-weather / day-night","Sensor · Mounting","Sensor · Price band","Country"], ranges:["Acoustic · Detection range (km)","Sensor · Detection range (km)"] };
const ACOUSTIC_CARDS = [["Acoustic · Detection range (km)","Detection range"," km"],["Acoustic · Type","Type"],["Acoustic · Coverage","Coverage"],["Acoustic · DoA accuracy","DoA accuracy"]];
const RF_CFG = { search:["Name","Company","Summary","Subtype"], selects:["Use class","RF · Detection mode","RF · Blind to RF-silent / autonomous","Sensor · Active/Passive","Sensor · All-weather / day-night","Sensor · Mounting","Sensor · Output data","Sensor · Price band","Country"], ranges:["RF · Simultaneous tracks","Sensor · Detection range (km)"] };
const RF_CARDS = [["RF · Frequency coverage","Frequency coverage"],["RF · Detection mode","Detection mode"],["RF · Protocol/signal library","Protocol / library"],["Sensor · Detection range (km)","Detection range"," km"]];
const GEN_CFG = { search:["Name","Company","Summary","Subtype"], selects:SHARED_SEL, ranges:["Sensor · Detection range (km)"] };
const GEN_CARDS = [["EO/IR · Spectral band","Spectral band"],["EO/IR · Resolution (px)","Resolution"],["Sensor · Detection range (km)","Detection range"," km"]];

// Top level = Active vs Passive (sensing principle). Subtabs = modality (Subcategory).
const SENSOR_TABS = [
  { key:"radar",     group:"Active sensors",  label:"Radar",     match:(s)=>first(s.Subcategory)==="Radar",                         cfg:RADAR_CFG,    cardFields:RADAR_CARDS },
  { key:"lidar",     group:"Active sensors",  label:"LiDAR",     match:(s)=>first(s.Subcategory)==="LiDAR",                         cfg:GEN_CFG,      cardFields:GEN_CARDS },
  { key:"sonar",     group:"Active sensors",  label:"Sonar",     match:(s)=>first(s.Subcategory)==="Sonar",                         cfg:ACOUSTIC_CFG, cardFields:ACOUSTIC_CARDS },
  { key:"ultrasonic",group:"Active sensors",  label:"Ultrasonic Sensors", match:(s)=>first(s.Subcategory)==="Ultrasonic Sensors",  cfg:GEN_CFG,      cardFields:GEN_CARDS },
  { key:"scatero",   group:"Active sensors",  label:"Scatterometers & Altimeters", match:(s)=>first(s.Subcategory)==="Scatterometers and Altimeters", cfg:GEN_CFG, cardFields:GEN_CARDS },
  { key:"tof",       group:"Active sensors",  label:"ToF & 3D Cameras", match:(s)=>first(s.Subcategory)==="Time-of-Flight (ToF) and 3D Cameras", cfg:GEN_CFG, cardFields:GEN_CARDS },
  { key:"eoir",      group:"Passive sensors", label:"EO/IR cameras",   match:(s)=>first(s.Subcategory)==="EO/IR cameras",            cfg:EOIR_CFG,     cardFields:EOIR_CARDS },
  { key:"thermal",   group:"Passive sensors", label:"Thermal imagers", match:(s)=>first(s.Subcategory)==="Thermal imagers",          cfg:EOIR_CFG,     cardFields:EOIR_CARDS },
  { key:"mshs",      group:"Passive sensors", label:"Multispectral / Hyperspectral", match:(s)=>first(s.Subcategory)==="Multispectral / Hyperspectral", cfg:GEN_CFG, cardFields:GEN_CARDS },
  { key:"rfsigint",  group:"Passive sensors", label:"RF / SIGINT detection", match:(s)=>first(s.Subcategory)==="RF / SIGINT detection", cfg:RF_CFG,    cardFields:RF_CARDS },
  { key:"pacoustic", group:"Passive sensors", label:"Passive acoustic", match:(s)=>first(s.Subcategory)==="Passive acoustic",        cfg:ACOUSTIC_CFG, cardFields:ACOUSTIC_CARDS },
  { key:"ew",        group:"Passive sensors", label:"Signals / EW",    match:(s)=>first(s.Subcategory)==="Signals / EW",             cfg:RF_CFG,       cardFields:RF_CARDS },
];

// ---------- data completeness ----------
// Share of a fixed 19-item checklist we actually hold for a product, so the figure is
// comparable across the whole catalogue. Deliberately leaves out the role-dependent
// facets (strike depth, threat vector, regulatory class, dual-use) — counting those
// would penalise a survey drone for not being a weapon. Mission is one item, satisfied
// by any of military / civil / dual-use. `Image` is not counted: no product has one yet.
const PCT_IDENTITY = ["Company", "Country", "Summary", "Website"];
const PCT_SPECS = ["UAV · MTOW (kg)", "UAV · Range (km)", "UAV · Endurance (min)",
                   "UAV · Max speed (km/h)", "UAV · Max payload (kg)"];
const PCT_CLASS = ["Taxonomy · Domain", "Taxonomy · Airframe / lift type", "Taxonomy · Weight / class",
                   "Taxonomy · Propulsion", "Taxonomy · Control / autonomy level",
                   "Taxonomy · Range / endurance", "Taxonomy · Speed regime",
                   "Taxonomy · Origin / supply chain", "Taxonomy · Signature / detectability"];
const PCT_MISSION = ["Taxonomy · Mission / use case – military", "Taxonomy · Mission / use case – civil",
                     "Taxonomy · Mission / use case – dual-use / improvised"];
const PCT_TOTAL = PCT_IDENTITY.length + PCT_SPECS.length + PCT_CLASS.length + 1;
const hasVal = (v) => v != null && v !== "" && !(Array.isArray(v) && v.length === 0);
function completeness(row) {
  if (row.__pct != null) return row.__pct;
  let n = 0;
  for (const k of PCT_IDENTITY) if (hasVal(row[k])) n++;
  for (const k of PCT_SPECS) if (hasVal(row[k])) n++;
  for (const k of PCT_CLASS) if (hasVal(row[k])) n++;
  if (PCT_MISSION.some((k) => hasVal(row[k]))) n++;
  return (row.__pct = Math.round((100 * n) / PCT_TOTAL));
}

// Counter-UAS, Software and Other arrive from news extraction and are thin: country is
// filled on ~80%, company on ~60%, almost nothing else. So they get a light config —
// search plus the handful of fields that actually exist — rather than a wall of dashes.
const LEAN_SEARCH = ["Name", "Company", "Summary", "Subtype"];
const CUAS_CFG = {
  search: LEAN_SEARCH,
  selects: ["Country", "Category", "Subcategory"],
  ranges: [],
};
const SOFTWARE_CFG = {
  search: LEAN_SEARCH,
  selects: ["Country", "Subcategory"],
  ranges: [],
};
const OTHER_CFG = {
  search: LEAN_SEARCH,
  selects: ["Country", "Subcategory"],
  ranges: [],
};
const CFG_BY_CAT = { cuas: CUAS_CFG, software: SOFTWARE_CFG, other: OTHER_CFG };

const els = {
  tabs: document.getElementById("tabs"),
  subtabs: document.getElementById("subtabs"),
  facets: document.getElementById("facets"),
  search: document.getElementById("search"),
  reset: document.getElementById("reset"),
  grid: document.getElementById("grid"),
  empty: document.getElementById("empty"),
  meta: document.getElementById("meta"),
};

let sectionRequest = 0;
const state = { cat: null, subKey: null, rows: [], allSensors: [], cfg: null, cardFields: null, filters: null };

// ---------- helpers ----------
const asArray = (v) => (Array.isArray(v) ? v : v == null ? [] : [v]);
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Product names here are often several things joined with slashes — "Airborne/space/ground
// SAR sensors", "X/C/L/Ku/Ka". A browser treats each of those as one unbreakable word, so a
// single name was forcing its whole grid column wider than the other two. A zero-width space
// after each separator lets the line break at the slash instead of mid-word.
const softBreak = (s) => String(s == null ? "" : s).replace(/([\/\u00b7])/g, "$1\u200b");
const num = (v) => (typeof v === "number" ? v : null);
const up = (s) => String(s || "").toUpperCase();
const first = (v) => asArray(v)[0];

const ISO2 = { "United States":"US","United Kingdom":"GB","Germany":"DE","France":"FR","Israel":"IL","Ukraine":"UA","Poland":"PL","Netherlands":"NL","Sweden":"SE","Italy":"IT","Australia":"AU","Norway":"NO","Czechia":"CZ","Czech Republic":"CZ","China":"CN","Turkey":"TR","Türkiye":"TR","Iran":"IR","Russia":"RU","India":"IN","Japan":"JP","South Korea":"KR","Spain":"ES","Switzerland":"CH","Canada":"CA","Finland":"FI","Estonia":"EE","Latvia":"LV","Lithuania":"LT","Austria":"AT","Belgium":"BE","Denmark":"DK","Portugal":"PT","Greece":"GR","Romania":"RO","Bulgaria":"BG","Slovakia":"SK","Slovenia":"SI","Croatia":"HR","Serbia":"RS","United Arab Emirates":"AE","Saudi Arabia":"SA","South Africa":"ZA","Brazil":"BR","Taiwan":"TW","Singapore":"SG","New Zealand":"NZ","Ireland":"IE" };
function geoBadge(country) {
  const name = first(country) || "";
  const iso = ISO2[name];
  const code = iso || (name || "—").slice(0, 14);
  const flag = iso ? String.fromCodePoint(...[...iso].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "";
  const ru = name === "Russia" ? " ru" : "";
  return `<span class="geo-badge${ru}">${flag} ${esc(code)}</span>`;
}

// ---------- SVG art ----------
function schematicSVG(kind) {
  const grid = `<g opacity=".5">${[1,2,3,4,5,6,7].map(i=>`<line x1="${i*50}" y1="0" x2="${i*50}" y2="280" stroke="rgba(255,255,255,.05)"/>`).join("")}${[1,2,3,4,5].map(i=>`<line x1="0" y1="${i*47}" x2="400" y2="${i*47}" stroke="rgba(255,255,255,.05)"/>`).join("")}</g>`;
  const cross = `<g stroke="rgba(255,255,255,.18)" stroke-width="1" fill="none"><circle cx="200" cy="140" r="108" stroke-dasharray="2 4"/><line x1="50" y1="140" x2="350" y2="140"/><line x1="200" y1="30" x2="200" y2="250"/></g>`;
  const s = 'stroke="currentColor" stroke-width="1.5" fill="none"';
  let body = "";
  if (kind === "quad") body = `<g ${s}><line x1="130" y1="80" x2="270" y2="200"/><line x1="270" y1="80" x2="130" y2="200"/><rect x="182" y="122" width="36" height="36" rx="3"/>${[[130,80],[270,80],[130,200],[270,200]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="22"/><circle cx="${x}" cy="${y}" r="34" stroke-dasharray="1 3"/>`).join("")}<circle cx="200" cy="170" r="6" fill="currentColor"/></g>`;
  else if (kind === "hex") { const pts = Array.from({length:6},(_,i)=>{const a=(i*60-90)*Math.PI/180;return [200+Math.cos(a)*88,140+Math.sin(a)*88];}); body = `<g ${s}>${pts.map(([x,y])=>`<line x1="200" y1="140" x2="${x}" y2="${y}"/><circle cx="${x}" cy="${y}" r="17"/>`).join("")}<polygon points="${Array.from({length:6},(_,i)=>{const a=i*60*Math.PI/180;return `${200+Math.cos(a)*26},${140+Math.sin(a)*26}`;}).join(" ")}"/></g>`; }
  else if (kind === "vtol") body = `<g ${s}><ellipse cx="200" cy="145" rx="80" ry="13"/><path d="M170 133 L100 92 L82 94 L165 138 Z"/><path d="M230 133 L300 92 L318 94 L235 138 Z"/><path d="M170 157 L100 198 L82 196 L165 152 Z"/><path d="M230 157 L300 198 L318 196 L235 152 Z"/>${[[100,92],[300,92],[100,198],[300,198]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="15"/><circle cx="${x}" cy="${y}" r="26" stroke-dasharray="1 3"/>`).join("")}<rect x="172" y="138" width="56" height="14" rx="4"/></g>`;
  else body = `<g ${s}><path d="M90 140 L285 140 L312 145 L285 150 L90 150 Q72 145 90 140 Z"/><path d="M170 122 L232 62 L260 62 L220 126 Z"/><path d="M170 168 L232 228 L260 228 L220 164 Z"/><path d="M285 145 L322 116 L332 118 L298 148 Z"/><path d="M285 145 L322 174 L332 172 L298 142 Z"/><circle cx="100" cy="145" r="6" fill="currentColor"/><line x1="312" y1="135" x2="312" y2="155" stroke-width="2.5"/></g>`;
  return `<svg class="art-svg" viewBox="0 0 400 280" width="100%" height="100%">${grid}${cross}${body}</svg>`;
}
function frameKind(frame) {
  const f = String(frame || "").toLowerCase();
  if (f.includes("vtol") || f.includes("tiltrotor") || f.includes("tailsitter") || f.includes("hybrid")) return "vtol";
  if (f.includes("quad")) return "quad";
  if (f.includes("hexa") || f.includes("octo") || f.includes("multirotor") || f.includes("helicopter") || f.includes("rotor")) return "hex";
  return "fixed";
}
function sensorKind(row) {
  const sub = String(row.Subtype || "").toLowerCase(), cat = String(row.Subcategory || "").toLowerCase();
  if (cat.includes("acoustic") || sub.includes("acoustic")) return "acoustic";
  if (cat.includes("rf") || sub.includes("rf")) return "rf";
  if (sub.includes("passive")) return "passive";
  if (cat.includes("eo") || cat.includes("thermal") || sub.includes("optical") || sub.includes("eo") || sub.includes("thermal")) return "eo";
  return "radar";
}
function sensorGlyph(kind) {
  const c = "currentColor";
  if (kind === "acoustic") return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.4"><circle cx="7.5" cy="12" r="2.2" fill="${c}"/><path d="M12 8 Q15 12 12 16"/><path d="M15.5 6 Q20 12 15.5 18"/></svg>`;
  if (kind === "rf") return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.4"><line x1="4" y1="18.5" x2="20" y2="18.5"/><rect x="5.5" y="12" width="2.4" height="6.5" fill="${c}" stroke="none"/><rect x="10" y="8" width="2.4" height="10.5" fill="${c}" stroke="none"/><rect x="14.5" y="10.5" width="2.4" height="8" fill="${c}" stroke="none"/></svg>`;
  if (kind === "passive") return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.4"><line x1="12" y1="20" x2="12" y2="9"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="9.5" y1="14.5" x2="14.5" y2="14.5"/><circle cx="12" cy="20" r="1.3" fill="${c}"/></svg>`;
  if (kind === "eo") return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.4"><path d="M2 12 Q12 4 22 12 Q12 20 2 12 Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  return `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.4"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="${c}"/><line x1="12" y1="12" x2="20" y2="6.5"/></svg>`;
}

function card(row) {
  const href = `/${state.cat}/${encodeURIComponent(row.slug)}/`;
  const name = row.Name || "Untitled";
  const company = first(row.Company);
  const companySlug = row.CompanySlug;
  const country = first(row.Country);
  const category = first(row.Subcategory) || first(row.Subtype);
  const status = first(row.Status) || first(row["UAV · Production status"]);
  let photo;
  try { if (row.Image) photo = new URL(row.Image, location.origin + "/"); } catch {}
  const fallback = artwork(row);
  const image = photo?.origin === location.origin
    ? `<img class="product-photo" src="${esc(photo.href)}" alt="" loading="lazy">` : "";
  const pct = state.cat === "uav" ? completeness(row) : null;
  const fields = state.cat === "uav" ? [
    ["Range", "UAV · Range (km)", "km"],
    ["Endurance", "UAV · Endurance (min)", "min"],
    ["Payload", "UAV · Max payload (kg)", "kg"],
    ["Max speed", "UAV · Max speed (km/h)", "km/h"],
    ["Take-off weight", "UAV · MTOW (kg)", "kg"]
  ] : state.cat === "sensors" ? [
    ["Sensor class","Use class",""],
    ["Price band","Sensor · Price band",""],
    ...(state.cardFields || []).map(([field,label,unit]) => [label,field,unit])
  ] : [
    ["Type","Subtype",""],
    ["Price band","Price",""]
  ];
  const facts = fields.flatMap(([label,field,unit]) => {
    const value = first(row[field]);
    if (value == null || String(value).trim() === "") return [];
    return `<div><dt>${esc(label)}</dt><dd>${esc(value)}${unit ? " " + esc(unit) : ""}</dd></div>`;
  }).slice(0,6);
  const propulsion = state.cat === "uav" && first(row["UAV · Propulsion"]);
  const role = first(row["UAV · Role"]);
  const frame = first(row["UAV · Frame type"]);
  const badges = [
    category ? `<span class="tag-${categoryTone(category, frame)}">${esc(category)}</span>` : "",
    role && role !== category ? `<span class="tag-role">${esc(role)}</span>` : ""
  ].join("");
  const element = document.createElement("article");
  element.className = "product";
  element.innerHTML = `
    <div class="product-cover">
      <div class="product-art" aria-hidden="true">${fallback}</div>${image}
      <div class="product-index">
        ${country ? `<span class="product-country">${countryFlag(country)}${esc(country)}</span>` : ""}
        ${status ? `<span class="product-status">${esc(status)}</span>` : ""}
      </div>
    </div>
    <div class="product-body">
      <a class="product-name" href="${href}">${esc(name)}</a>
      ${companySlug
        ? `<a class="product-maker maker-link" href="/companies/${encodeURIComponent(companySlug)}/">${esc(company)}</a>`
        : company ? `<div class="product-maker">${esc(company)}</div>` : ""}
      ${badges ? `<div class="product-tags">${badges}</div>` : ""}
      ${facts.length || propulsion ? `<dl class="product-facts">${facts.join("")}${propulsionMarkup(propulsion)}</dl>` : ""}
      ${row.Summary ? `<p class="product-summary">${esc(row.Summary)}</p>` : ""}
    </div>
    ${pct === null ? "" : `<div class="product-foot">
      <details class="explain"><summary>${pct}% data coverage</summary>
        <span>${pct}% of ${PCT_TOTAL} tracked UAV fields are filled in.</span></details>
    </div>`}`;
  element.querySelector("img")?.addEventListener("error", event => event.target.remove());
  return element;
}
function categoryTone(category, frame) {
  const sectionTones = {sensors:"sensor",cuas:"cuas",software:"software"};
  if (state.cat !== "uav") return sectionTones[state.cat] || "default";
  const type = [category,frame].filter(Boolean).join(" ");
  if (/vtol|tilt.?rotor|tilt.?wing|tail.?sitter|lift.and.cruise/i.test(type)) return "vtol";
  if (/multi.?rotor|quad|hexa|octo|helicopter|rotary|single.?rotor/i.test(type)) return "rotor";
  if (/fixed.?wing|flying.?wing/i.test(type)) return "fixed";
  return "default";
}
function propulsionMarkup(value) {
  if (!value) return "";
  const full = String(value).trim();
  if (!full) return "";
  const short = full.split(/\s*[(,;]/, 1)[0].trim();
  const display = full.length <= 42 ? esc(full) : `<details class="propulsion-details">
    <summary aria-label="Show full propulsion specification">${esc(short.length < full.length ? short : full)}</summary>
    <span>${esc(full)}</span>
  </details>`;
  return `<div class="product-propulsion"><dt>Propulsion</dt><dd>${display}</dd></div>`;
}
function countryFlag(country) {
  const iso = country === "USA" ? "US" : ISO2[country];
  if (!iso) return "";
  const flag = String.fromCodePoint(...Array.from(iso, letter => 0x1f1e6 + letter.charCodeAt(0) - 65));
  return `<span aria-hidden="true">${flag}</span>`;
}
function artwork(row) {
  const frame = first(row["UAV · Frame type"]);
  if (state.cat === "uav" && frame) return schematicSVG(frameKind(frame));
  if (state.cat === "sensors") return sensorGlyph(sensorKind(row));
  const letters = {uav:"UAV",cuas:"C-UAS",software:"SW",other:"HW"};
  return `<span class="art-letter">${letters[state.cat] || ""}</span>`;
}

// ---------- boot / tabs / filters / render ----------
async function boot() {
  const meta = await fetch("/data/meta.json").then((r) => r.json());
  state.meta = meta;
  if (els.meta) els.meta.textContent = `Updated ${new Date(meta.generatedAt).toLocaleDateString()}`;
  const productsMenu = document.getElementById("products-menu");
  const menus = [...document.querySelectorAll(".nav-dropdown")];
  const closeMenus = (except = null) => {
    menus.forEach(menu => { if (menu !== except) menu.open = false; });
  };
  menus.forEach(menu => menu.addEventListener("toggle", () => {
    if (menu.open) closeMenus(menu);
  }));
  document.addEventListener("click", event => {
    if (!event.target.closest(".nav-dropdown")) closeMenus();
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const openMenu = menus.find(menu => menu.open);
    if (!openMenu) return;
    closeMenus();
    openMenu.querySelector("summary").focus();
  });
  document.querySelector(".site-header .brand").addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.pathname !== "/") history.pushState(null, "", "/");
    applySection("uav").catch(showLoadError);
    window.scrollTo(0, 0);
  });
  Object.keys(meta.categories).forEach((key) => {
    const c = meta.categories[key];
    const a = document.createElement("a");      // real link → its own URL (/uav/, /sensors/)
    a.href = "/" + key + "/"; a.dataset.key = key;
    a.innerHTML = `${c.label}<span class="n">${new Intl.NumberFormat("en-GB").format(c.count)}</span>`;
    a.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      productsMenu.open = false;
      productsMenu.querySelector("summary").focus();
      go(key);
      window.scrollTo(0, 0);
    });
    els.tabs.appendChild(a);
  });
  els.search.addEventListener("input", () => {
    if (!state.filters) return;
    state.filters.search = els.search.value.toLowerCase().trim();
    render();
  });
  els.reset.addEventListener("click", resetFilters);
  window.addEventListener("popstate", () => applySection(sectionFromPath()).catch(showLoadError));
  await applySection(sectionFromPath());
}
// Which top-level section (UAVs / Sensors / future chapters) the URL points to.
function sectionFromPath() {
  const m = location.pathname.match(/^\/([^/]+)\/?/);
  const key = m && m[1];
  return (key && state.meta.categories[key]) ? key : Object.keys(state.meta.categories)[0];
}
function go(key) {
  if (location.pathname === "/" + key + "/" && key === state.cat) return;
  history.pushState(null, "", "/" + key + "/");   // update the URL without a reload
  applySection(key).catch(showLoadError);
}
function applySection(key) {
  if (!state.meta.categories[key]) key = Object.keys(state.meta.categories)[0];
  [...els.tabs.children].forEach(link => {
    if (link.dataset.key === key) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const label = state.meta.categories[key].label;
  els.search.setAttribute("aria-label", `Search ${label}`);
  document.querySelector(".results").setAttribute("aria-label", `${label} catalogue results`);
  const heading = document.querySelector(".results h1");
  if (heading) heading.textContent = location.pathname === "/" ? "Global UAV and counter-UAS catalogue" : `${label} catalogue`;
  const intro = document.querySelector(".results .lede");
  if (intro) intro.hidden = true;
  return selectCat(key, state.meta.categories[key].file);
}
async function selectCat(key, file) {
  const request = ++sectionRequest;
  const response = await fetch("/" + file);
  if (request !== sectionRequest) return;
  if (!response.ok) throw new Error(`Catalogue request failed (${response.status}).`);
  const data = await response.json();
  if (request !== sectionRequest) return;
  state.cat = key;
  if (key === "sensors") {
    state.allSensors = data;
    state.subKey = "radar";
    buildSubtabs();
    selectSub("radar");
  } else {
    els.subtabs.innerHTML = "";
    state.cfg = CFG_BY_CAT[key] || UAV_CFG;
    state.cardFields = null;
    state.rows = data;
    resetFilters();
  }
}
function buildSubtabs() {
  els.subtabs.innerHTML = "";
  if (state.cat !== "sensors") return;
  ["Active sensors", "Passive sensors"].forEach((g) => {
    const inGroup = SENSOR_TABS.filter((t) => t.group === g);
    const counts = inGroup.map((t) => state.allSensors.filter(t.match).length);
    if (!counts.some((n) => n > 0)) return;
    const h = document.createElement("div");
    h.className = "subtab-group";
    h.textContent = g;
    els.subtabs.appendChild(h);
    inGroup.forEach((t, i) => {
      if (counts[i] === 0) return;
      const b = document.createElement("button");
      b.innerHTML = `${t.label}<span class="n">${counts[i]}</span>`;
      b.classList.toggle("active", t.key === state.subKey);
      b.onclick = () => selectSub(t.key);
      els.subtabs.appendChild(b);
    });
  });
}
function selectSub(key) {
  state.subKey = key;
  const t = SENSOR_TABS.find((x) => x.key === key) || SENSOR_TABS[0];
  state.cfg = t.cfg;
  state.cardFields = t.cardFields;
  state.rows = state.allSensors.filter(t.match);
  buildSubtabs();
  resetFilters();
}
function resetFilters() {
  state.filters = { search: "", selects: {}, ranges: {}, showRussian: false, dualUse: false };
  // Seed the opt-out group with every value except the ones that start unticked. Because
  // the set is non-empty from the outset it acts as a real constraint, so Cancelled and
  // Discontinued are excluded until their boxes are ticked.
  const sf = state.cfg && state.cfg.statusField;
  if (sf) {
    const off = new Set(state.cfg.statusOffByDefault || []);
    const on = new Set();
    for (const row of state.rows) for (const v of asArray(row[sf])) if (!off.has(v)) on.add(v);
    state.filters.selects[sf] = on;
  }
  els.search.value = "";
  if (state.cfg) buildFacets();
  render();
}
function makeFacet(label) {
  const box = document.createElement("div");
  box.className = "facet collapsed";
  const head = document.createElement("button");
  head.type = "button"; head.className = "facet-h";
  head.innerHTML = `<span>${esc(label)}</span><span class="exp">Expand</span>`;
  const body = document.createElement("div"); body.className = "facet-body";
  head.addEventListener("click", () => { const collapsed = box.classList.toggle("collapsed"); head.querySelector(".exp").textContent = collapsed ? "Expand" : "Hide"; });
  box.appendChild(head); box.appendChild(body);
  return { box, body };
}
function buildFacets() {
  const { selects, ranges } = state.cfg;
  els.facets.innerHTML = "";
  for (const field of selects) {
    const counts = new Map();
    for (const row of state.rows) for (const val of asArray(row[field])) counts.set(val, (counts.get(val) || 0) + 1);
    if (counts.size === 0) continue;
    const { box, body } = makeFacet(field.replace(/^.*· /, ""));
    [...counts.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0]))).forEach(([val, n]) => {
      const label = document.createElement("label");
      label.innerHTML = `<input type="checkbox" /> <span>${esc(val)}</span><span class="n">${n}</span>`;
      const input = label.querySelector("input");
      input.checked = !!(state.filters.selects[field] || new Set()).has(val);
      input.addEventListener("change", (e) => {
        const set = state.filters.selects[field] || (state.filters.selects[field] = new Set());
        e.target.checked ? set.add(val) : set.delete(val);
        // For opt-in groups an empty set means "no constraint"; for the opt-out group it
        // means the user unticked everything, which really should show nothing.
        if (set.size === 0 && field !== state.cfg.statusField) delete state.filters.selects[field];
        render();
      });
      body.appendChild(label);
    });
    // Nothing selected in a group is not the same as "no such products": a group only
    // covers the rows that have been classified for it. Say how many it cannot speak for.
    const unclassified = state.rows.filter((r) => asArray(r[field]).length === 0).length;
    if (unclassified > 0) {
      const note = document.createElement("div");
      note.className = "facet-unclassified";
      note.textContent = `${unclassified} not yet classified`;
      body.appendChild(note);
    }
    els.facets.appendChild(box);
  }
  for (const field of ranges) {
    const nums = state.rows.map((r) => r[field]).filter((v) => typeof v === "number");
    if (nums.length === 0) continue;
    const lo = Math.min(...nums), hi = Math.max(...nums);
    const { box, body } = makeFacet(field.replace(/^.*· /, ""));
    body.innerHTML = `<div class="range"><input type="number" placeholder="${lo}" data-b="min"/><span>–</span><input type="number" placeholder="${hi}" data-b="max"/></div>`;
    body.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", () => {
      const mn = body.querySelector('[data-b="min"]').value, mx = body.querySelector('[data-b="max"]').value;
      state.filters.ranges[field] = { min: mn === "" ? null : +mn, max: mx === "" ? null : +mx };
      render();
    }));
    els.facets.appendChild(box);
  }
  const duField = state.cfg.dualUseField;
  if (duField && state.rows.some((r) => asArray(r[duField]).length > 0)) {
    const n = state.rows.filter((r) => asArray(r[duField]).length > 0).length;
    const du = document.createElement("label");
    du.className = "russia-toggle dual-use-toggle";
    du.innerHTML = `<input type="checkbox" /> <span>Dual-use / improvised only</span><span class="n">${n}</span>`;
    du.querySelector("input").checked = state.filters.dualUse;
    du.querySelector("input").addEventListener("change", (e) => { state.filters.dualUse = e.target.checked; render(); });
    els.facets.appendChild(du);
  }

  const rb = document.createElement("label");
  rb.className = "russia-toggle";
  rb.innerHTML = `<input type="checkbox" /> <span>Russian products</span>`;
  rb.querySelector("input").checked = state.filters.showRussian;
  rb.querySelector("input").addEventListener("change", (e) => { state.filters.showRussian = e.target.checked; render(); });
  els.facets.appendChild(rb);
}
function matches(row) {
  const f = state.filters;
  if (!f.showRussian && first(row.Country) === "Russia") return false;
  if (f.dualUse && asArray(row[state.cfg.dualUseField]).length === 0) return false;
  if (f.search) {
    const hay = state.cfg.search.map((k) => asArray(row[k]).join(" ")).join(" ").toLowerCase();
    if (!hay.includes(f.search)) return false;
  }
  for (const [field, set] of Object.entries(f.selects)) if (!asArray(row[field]).some((v) => set.has(v))) return false;
  for (const [field, { min, max }] of Object.entries(f.ranges)) {
    const v = row[field];
    if (typeof v !== "number") return false;
    if (min != null && v < min) return false;
    if (max != null && v > max) return false;
  }
  return true;
}
const PAGE_SIZE = 36;
let matchesOnPage = [];
let shown = 0;
const more = document.getElementById("more");
const resultsCount = document.getElementById("results-count");
const number = new Intl.NumberFormat("en-GB");
function appendResults() {
  const next = matchesOnPage.slice(shown, shown + PAGE_SIZE);
  els.grid.append(...next.map(card));
  shown += next.length;
  resultsCount.textContent = `${number.format(shown)} of ${number.format(matchesOnPage.length)} results`;
  more.hidden = shown >= matchesOnPage.length;
}
more.addEventListener("click", () => {
  const firstNew = shown;
  appendResults();
  els.grid.children[firstNew]?.querySelector(".product-name").focus({preventScroll:true});
});
function render() {
  const byName = (a, b) => String(a.Name || "").localeCompare(String(b.Name || ""));
  matchesOnPage = state.rows.filter(matches).sort(
    state.cat === "uav" ? (a, b) => completeness(b) - completeness(a) || byName(a, b) : byName);
  els.grid.className = "grid " + state.cat;
  els.grid.replaceChildren();
  els.empty.textContent = "No products match these filters.";
  els.empty.hidden = matchesOnPage.length > 0;
  shown = 0;
  appendResults();
}

// A failed fetch used to replace the whole document, taking the heading, the navigation
// and the static list of records with it. Keep the page and report the failure next to
// the filters instead — the static first page in #grid stays readable and linkable.
function showLoadError(e) {
  console.error(e);
  const box = document.getElementById("empty");
  if (box) {
    box.hidden = false;
    box.textContent = "The live filters could not load (" + e.message + "). " +
      "The listing below still works, and reloading usually fixes it.";
  }
}

const mobile = matchMedia("(max-width: 760px)");
const controls = document.getElementById("filter-controls");
const sidebar = document.getElementById("filter-sidebar");
const drawer = document.getElementById("filter-drawer");
const drawerBody = document.getElementById("drawer-body");
const openFilters = document.getElementById("open-filters");
function placeFilters() {
  if (drawer.open) drawer.close();
  (mobile.matches ? drawerBody : sidebar).appendChild(controls);
}
placeFilters();
mobile.addEventListener("change", placeFilters);
openFilters.addEventListener("click", () => {
  if (!mobile.matches || drawer.open) return;
  drawer.showModal();
  openFilters.setAttribute("aria-expanded", "true");
});
drawer.addEventListener("close", () => openFilters.setAttribute("aria-expanded", "false"));
document.getElementById("close-filters").onclick = () => drawer.close();
document.getElementById("show-results").onclick = () => {
  drawer.close();
  resultsCount.focus({preventScroll:true});
  resultsCount.scrollIntoView({block:"nearest"});
};

boot().catch(showLoadError);

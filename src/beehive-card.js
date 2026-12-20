/**
 * beehive-card / beehive-mini-card: the apiary, illustrated. Each hive's weight over the last 30 days and its change in
 * 24 hours, the brood temperature and the humidity, the bees' activity of the day, and an alert banner when a hive needs
 * a look: a sudden weight loss (a possible swarm), a brood too cold, a sensor that does not answer.
 * https://github.com/juju35/ha-beehive-card
 */

// The badge's icon.
const BH_ICON = "mdi:beehive-outline";
// The statistics are fetched again every hour.
const BH_REFRESH = 60 * 60 * 1000;
const BH_HOUR = 3.6e6;
const BH_DAY = 24 * BH_HOUR;
// One loop of the bees' flight (s).
const BH_LOOP = 4;
// A weight change under this (kg in 24 h) is "stable", over it "nectar flow".
const BH_FLOW = 0.2;
// The supers drawn on a hive when `supers` is not set, and the most a hive can carry in the banner.
const BH_SUPERS = 2;
const BH_MAX_SUPERS = 4;

// ── Readings ─────────────────────────────────────────────────────────────────
// A sensor's number, or null when it does not answer.
const bhNum = (st) => {
  if (!st || ["unavailable", "unknown", ""].includes(st.state)) return null;
  const v = Number(st.state);
  return Number.isFinite(v) ? v : null;
};

// A weight in kilograms, whatever its unit (kg, g, lb).
// A temperature sensor's unit: °F for a Fahrenheit sensor, else °C.
const bhDeg = (st) => (/°?\s*F$/i.test(String(st?.attributes?.unit_of_measurement ?? "").trim()) ? "°F" : "°C");

const bhKg = (v, unit) => {
  if (v == null) return null;
  const k = { kg: 1, g: 0.001, lb: 0.4536 }[String(unit || "kg").trim()];
  return k ? v * k : v;
};

// The area of an entity: its own, else its device's.
const bhAreaOf = (hass, id) => {
  const e = hass.entities?.[id];
  return e?.area_id || (e?.device_id ? hass.devices?.[e.device_id]?.area_id : undefined);
};

const BH_HIVE_NAMES = /hive|ruche|bee|abeil|bienen|beute|colmena|alveare|arnia|bijenkast|ul\b|úľ|kosz|stup|kaptár|κυψέλ|улей|вулик|кошер/i;
const BH_WEIGHT_UNITS = new Set(["kg", "g", "lb"]);

// The hives of the home, from the registry: each device holding a weight sensor (in `area` when set, else named like a
// hive) is a hive, with that device's temperature, humidity and activity sensors.
const bhDiscover = (hass, area) => {
  const byDevice = new Map();
  for (const id of Object.keys(hass.states || {})) {
    if (!id.startsWith("sensor.")) continue;
    const st = hass.states[id];
    const reg = hass.entities?.[id];
    if (reg?.hidden || reg?.entity_category) continue;
    const label = `${id} ${st.attributes?.friendly_name || ""}`;
    if (area ? bhAreaOf(hass, id) !== area : !BH_HIVE_NAMES.test(label)) continue;
    const key = reg?.device_id || id;
    const hive = byDevice.get(key) || {};
    const unit = String(st.attributes?.unit_of_measurement ?? "").trim();
    const dc = st.attributes?.device_class;
    if (!hive.weight && (dc === "weight" || BH_WEIGHT_UNITS.has(unit))) hive.weight = id;
    else if (!hive.temperature && dc === "temperature") hive.temperature = id;
    else if (!hive.humidity && dc === "humidity") hive.humidity = id;
    else if (!hive.activity && /activ|traffic|flight|count|bees|abeilles|flug|vuelo|volo/i.test(label)) hive.activity = id;
    else continue;
    const name = reg?.device_id ? hass.devices?.[reg.device_id]?.name_by_user || hass.devices?.[reg.device_id]?.name : "";
    if (name && !hive.name) hive.name = name;
    byDevice.set(key, hive);
  }
  return [...byDevice.values()].filter((h) => h.weight).slice(0, 3);
};

// The hives of the config: `hives`, else one hive from the flat options, else the discovered ones.
const bhHives = (hass, c) => {
  if (Array.isArray(c.hives) && c.hives.length) return c.hives.slice(0, 3).map((h) => (typeof h === "string" ? { weight: h } : h)).filter((h) => h && (h.weight || h.temperature));
  if (c.weight || c.temperature) return [{ name: c.hive_name, weight: c.weight, temperature: c.temperature, humidity: c.humidity, activity: c.activity, supers: c.supers }];
  return bhDiscover(hass, c.area);
};

// The Intl formats, made once per language and options (a render formats many numbers).
const bhIntlCache = new Map();
const bhIntl = (Kind, lang, opts) => {
  const key = `${Kind.name}|${lang}|${JSON.stringify(opts)}`;
  if (!bhIntlCache.has(key)) bhIntlCache.set(key, new Kind(lang, opts));
  return bhIntlCache.get(key);
};

// ── Banner ───────────────────────────────────────────────────────────────────
// The illustrated header's scene: 230 × 80, drawn to the banner's right edge over the sky and the hills. One to three
// Langstroth hives on their blocks and stand — the brood box and its supers (`supers`), the metal roof, the entrance and
// its landing board —, a scale under each weighed hive, lavender at either side. By day the bees fly around the hives
// while they are active (an SVG animation); at night they are inside. A hive needing a look carries an amber mark.
const bhLg = (id, a, b, horizontal) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const bhBee = (x, y, r) =>
  `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse cx="-1.5" cy="-2.6" rx="2.4" ry="1.5" fill="#fff" opacity=".85" transform="rotate(-25 -1.5 -2.6)"/><ellipse cx="1" cy="-2.8" rx="2.2" ry="1.4" fill="#fff" opacity=".7" transform="rotate(20 1 -2.8)"/><ellipse rx="3.4" ry="2.3" fill="#f2b632"/><path d="M-1 -2.2v4.4M1.2 -2.2v4.4" stroke="#2b2b2b" stroke-width="1"/><circle cx="-3.4" cy="-.2" r="1.3" fill="#2b2b2b"/></g>`;
const bhLavender = (x) =>
  `<ellipse cx="${x}" cy="78" rx="9" ry="4" fill="#7c9a6a"/>${Array.from(
    { length: 7 },
    (_, k) => `<path d="M${(x - 7 + k * 2.4).toFixed(1)} 78V${68 + (k % 3) * 2}" stroke="#7c9a6a" stroke-width=".8"/><ellipse cx="${(x - 7 + k * 2.4).toFixed(1)}" cy="${67 + (k % 3) * 2}" rx="1.1" ry="2.6" fill="#9b7fd0"/>`,
  ).join("")}`;
const bhTuft = (x) => `<path d="M${x} 80l-2-5M${x} 80v-6M${x} 80l2.5-5" stroke="#5f9a3a" stroke-width="1.2" stroke-linecap="round"/>`;

const bhScene = ({ night, hives, animate, uid, bees }) => {
  const n = Math.max(1, Math.min(3, hives.length));
  const xs = { 1: [94], 2: [62, 132], 3: [28, 94, 160] }[n];
  const g = (s) => `bh${uid}${s}`;
  let out = `<defs>${bhLg(g("box"), "#f0c75a", "#d9a93a", true)}${bhLg(g("lid"), "#c6ccd4", "#9aa3ad")}</defs>`;
  if (night) out += `<circle cx="20" cy="14" r="6.5" fill="#eef1f6"/><circle cx="23" cy="12" r="5.8" fill="#13203a"/><circle cx="48" cy="8" r=".9" fill="#c9d3e6"/><circle cx="6" cy="30" r=".7" fill="#c9d3e6"/>`;
  out += (n < 3 ? bhLavender(30) : "") + bhLavender(214) + bhTuft(48) + bhTuft(124) + bhTuft(188);
  for (let i = 0; i < n; i++) {
    const h = hives[i] || {};
    const x = xs[i];
    const supers = Math.max(0, Math.min(BH_MAX_SUPERS, Number.isFinite(Number(h.supers)) && h.supers !== "" && h.supers != null ? Math.round(Number(h.supers)) : BH_SUPERS));
    out += `<ellipse cx="${x + 22}" cy="80.6" rx="26" ry="1.8" fill="#1d2a1a" opacity=".25"/>`;
    out += `<rect x="${x - 2}" y="74" width="8" height="6" fill="#9aa1a9"/><rect x="${x + 38}" y="74" width="8" height="6" fill="#9aa1a9"/><rect x="${x - 4}" y="71" width="52" height="3.5" fill="#7a5a3c"/>`;
    if (h.weighed) out += `<rect x="${x - 2}" y="76" width="48" height="2.2" rx=".6" fill="#5d6472"/><rect x="${x + 38}" y="73.4" width="6" height="2.6" rx=".6" fill="#2f343c"/><rect x="${x + 39}" y="74.2" width="3" height="1" fill="#5fd068"/>`;
    let y = 71;
    out += `<path d="M${x + 2} ${y}H${x + 42}L${x + 46} ${y + 3}H${x - 2}Z" fill="#c99a2e"/>`;
    for (const bh of [16, ...Array(supers).fill(11)]) {
      y -= bh;
      out += `<rect x="${x}" y="${y}" width="44" height="${bh}" fill="url(#${g("box")})" stroke="#c4922c" stroke-width=".6"/><rect x="${x + 17}" y="${(y + bh / 2 - 1.4).toFixed(1)}" width="10" height="2.8" rx="1.4" fill="#b07f22"/>`;
    }
    out += `<rect x="${x + 14}" y="68" width="16" height="2.4" fill="#3a2a1c"/>`;
    out += `<rect x="${x - 3}" y="${y - 5}" width="50" height="5.5" rx="1" fill="url(#${g("lid")})"/><rect x="${x - 3}" y="${y - 5}" width="50" height="1.4" fill="#e3e7ec"/>`;
    if (h.alert) out += `<g class="mark"><circle cx="${x + 40}" cy="${y - 9}" r="5" fill="#e8590c" stroke="#fff" stroke-width="1.2"/><path d="M${x + 40} ${y - 11.6}v3.2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/><circle cx="${x + 40}" cy="${y - 6.2}" r=".9" fill="#fff"/></g>`;
  }
  if (night) return `${out}<rect width="230" height="80" fill="#0b1426" opacity=".42"/>`;
  if (!bees) return out;
  // The bees: around the entrances and on their way to the flowers.
  const spots = [];
  for (let i = 0; i < n; i++) spots.push([xs[i] + 14, 62, -10], [xs[i] + 30, 58, 15]);
  spots.push([xs[0] - 8, 50, 10], [xs[n - 1] + 52, 46, -15]);
  const fly = (k) =>
    animate
      ? `<animateTransform attributeName="transform" type="translate" values="0 0;${k % 2 ? 4 : -4} -3;0 -5;${k % 2 ? -3 : 3} -2;0 0" dur="${BH_LOOP}s" begin="${(-k * 0.6).toFixed(1)}s" repeatCount="indefinite"/>`
      : "";
  const path = `<path d="M${xs[0] + 20} 62q14-14 30-18t${n > 1 ? 40 : 30} 4" stroke="#5d6472" stroke-width=".7" stroke-dasharray="1.5 2.5" fill="none" opacity=".55"/>`;
  return `${out}${path}${spots.map(([x, y, r], k) => `<g class="bee">${bhBee(x, y, r)}${fly(k)}</g>`).join("")}`;
};

// The sky and the hills behind the scene, edge to edge.
const bhHills = (night) => {
  const [a, b] = night ? ["#1f3346", "#1a2c3c"] : ["#cfe1c4", "#b9d6a8"];
  return `<svg class="hills" viewBox="0 0 380 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 64Q40 54 90 60T190 56T290 59T380 54V80H0Z" fill="${a}"/><path d="M0 72Q60 64 130 69T260 67T380 68V80H0Z" fill="${b}"/>${night ? "" : '<g fill="#fff" opacity=".8"><ellipse cx="200" cy="14" rx="14" ry="4"/><ellipse cx="210" cy="11" rx="8" ry="4"/></g>'}</svg>`;
};

// The status pill's place, decided by measurement after each render and each new width (the same rule on every
// card): on the title row, right after the title, only when the whole title and the pill's whole label fit there;
// otherwise on its own line under the subtitle (clamped to one line). When the label is still cut there, or the text
// block leaves the banner or runs over its ground strip, the pill keeps its dot alone, on the title row (its label
// stays in title and aria-label). A card of 200 px or less shows the dot alone anyway (CSS), beside the title.
// A text's whole width (px, fractional), cut or not: its text measured by a range, which neither the ellipsis nor the
// box clips — scrollWidth and clientWidth are whole pixels, so a text cut by less than one went unseen.
const bhTextWidth = (el) => {
  let w = 0;
  try {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    w = range.getBoundingClientRect().width;
  } catch {
    // No range (an old engine): the box's measures below.
  }
  return Math.max(w, el.scrollWidth > el.clientWidth ? el.scrollWidth : el.getBoundingClientRect().width);
};
const bhPlacePill = (head, row, ground) => {
  if (!head) return;
  head.removeAttribute("data-wrap");
  head.removeAttribute("data-dot");
  const pill = row.querySelector(":scope > .bpill, :scope > .pill");
  const text = pill?.querySelector(".bpt, .pt");
  if (!text?.getBoundingClientRect || text.getBoundingClientRect().width <= 1) return;
  const name = row.querySelector(".title");
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  const title = name ? bhTextWidth(name) + gap : 0;
  if (title + pill.getBoundingClientRect().width <= row.getBoundingClientRect().width + 0.05) return;
  head.setAttribute("data-wrap", "");
  const box = row.parentElement.getBoundingClientRect();
  const frame = head.getBoundingClientRect();
  const out = ground && (box.bottom > ground.getBoundingClientRect().top + 0.5 || box.top < frame.top - 0.5);
  if (bhTextWidth(text) > text.getBoundingClientRect().width + 0.05 || out) {
    head.removeAttribute("data-wrap");
    head.setAttribute("data-dot", "");
  }
};

// ── Card ─────────────────────────────────────────────────────────────────────
class BeehiveCard extends RcCard {
  static tag = "beehive-card";
  static i18n = BH_I18N;
  static defaults = { illustration: true, illustration_theme: "auto", show_subtitle: true, show_history: true, show_activity: true, animations: true, swarm_drop: 1.5, brood_min: 32 };

  // The hives found in the home (a weight sensor named like a hive), else an empty card that says so.
  static getStubConfig(hass) {
    const found = hass ? bhDiscover(hass) : [];
    if (found.length > 1) return { hives: found.map(({ name, ...h }) => h) };
    return found[0] ? { weight: found[0].weight, ...(found[0].temperature ? { temperature: found[0].temperature } : {}) } : {};
  }

  getCardSize() {
    return 7;
  }

  connectedCallback() {
    super.connectedCallback?.();
    // Shown again: back to the first hive needing a look.
    this._picked = false;
    this._sig = null;
    this._timer ??= setInterval(() => this._fetch(), BH_REFRESH);
    if (typeof ResizeObserver !== "function") return;
    this._resize ??= new ResizeObserver((entries) => {
      const w = entries.at(-1).contentRect.width;
      if (w === this._fitWidth) return;
      this._fitWidth = w;
      cancelAnimationFrame(this._fitFrame);
      this._fitFrame = requestAnimationFrame(() => this._fitPill());
    });
    this._resize.observe(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback?.();
    clearInterval(this._timer);
    this._timer = undefined;
    this._resize?.disconnect();
    this._fitWidth = undefined;
    if (this._fitFrame) cancelAnimationFrame(this._fitFrame);
  }

  // The hives' configs, looked for again only when the config or the registry changes.
  _hiveConfigs() {
    return rcMemo((this._memo ||= {}), "hives", [this._config, this._hass.entities, this._hass.devices], () => bhHives(this._hass, this._config));
  }

  // The recorder's statistics: the daily mean weight of each hive over 31 days, and the hourly means of the weights and
  // the activity sensors since 25 hours ago (the 24 h change, the day's activity).
  async _fetch() {
    const h = this._hass;
    const hives = this._hiveConfigs();
    const weights = hives.map((x) => x.weight).filter(Boolean);
    const acts = hives.map((x) => x.activity).filter(Boolean);
    if (!h?.callWS || (!weights.length && !acts.length) || this._busy) return;
    this._busy = true;
    const now = Date.now();
    const tz = rcZone(h);
    const start = new Date(rcDayStart(now, tz, -30));
    const from = Math.min(rcDayStart(now, tz), now - 25 * BH_HOUR);
    const key = [...weights, ...acts].join("|");
    const ask = (ids, startTime, period) =>
      ids.length
        ? h.callWS({ type: "recorder/statistics_during_period", start_time: new Date(startTime).toISOString(), end_time: new Date(now).toISOString(), statistic_ids: ids, period, types: ["mean"] }).catch(() => null)
        : Promise.resolve(null);
    try {
      const [daily, hourly] = await Promise.all([ask(weights, start.getTime(), "day"), ask([...weights, ...acts], from, "hour")]);
      const read = (r, sid) => (r?.[sid] || []).map((x) => ({ start: typeof x.start === "number" ? x.start : new Date(x.start).getTime(), mean: Number(x.mean) })).filter((x) => Number.isFinite(x.mean));
      this._ws = {
        key,
        day: rcDayStart(now, tz),
        daily: Object.fromEntries(weights.map((sid) => [sid, read(daily, sid)])),
        hourly: Object.fromEntries([...weights, ...acts].map((sid) => [sid, read(hourly, sid)])),
      };
    } finally {
      this._busy = false;
    }
    this._sig = null;
    this._render();
  }

  _fmt(v, digits) {
    try {
      return bhIntl(Intl.NumberFormat, this._lang(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
    } catch {
      return v.toFixed(digits);
    }
  }

  _kg(v) {
    return v == null ? "—" : `${this._fmt(v, 1)} kg`;
  }

  // A signed change: "+0.4 kg", "−1.8 kg".
  _delta(v) {
    if (v == null) return "—";
    return `${v >= 0 ? "+" : "−"}${this._fmt(Math.abs(v), 1)} kg`;
  }

  _date(t) {
    try {
      return bhIntl(Intl.DateTimeFormat, this._lang(), { month: "short", day: "numeric", timeZone: rcZone(this._hass) }).format(new Date(t));
    } catch {
      return new Date(t).toDateString();
    }
  }

  // Each hive's readings, its history and its alert; the apiary's state.
  _collect() {
    const h = this._hass;
    const c = this._config;
    const now = Date.now();
    const confs = this._hiveConfigs();
    const ws = this._ws;
    const key = [...confs.map((x) => x.weight).filter(Boolean), ...confs.map((x) => x.activity).filter(Boolean)].join("|");
    // Fetched at first, every BH_REFRESH, and on a new day or new sensors.
    if (key && h.callWS && !this._busy && (!ws || ws.key !== key || ws.day !== rcDayStart(now, rcZone(h)))) this._fetch();
    const fresh = ws && ws.key === key ? ws : null;
    const drop = Math.max(0.1, Number(c.swarm_drop) || 1.5);
    const broodMin = Number.isFinite(Number(c.brood_min)) ? Number(c.brood_min) : 32;
    const hives = confs.map((x, i) => {
      const wst = x.weight ? h.states[x.weight] : undefined;
      const weight = bhKg(bhNum(wst), wst?.attributes?.unit_of_measurement);
      const tst = x.temperature ? h.states[x.temperature] : undefined;
      const temp = bhNum(tst);
      // The brood's temperature in the sensor's unit; compared with brood_min (°C) in °C.
      const tempUnit = bhDeg(tst);
      const tempC = temp != null && tempUnit === "°F" ? ((temp - 32) * 5) / 9 : temp;
      const hum = bhNum(x.humidity ? h.states[x.humidity] : undefined);
      const unit = wst?.attributes?.unit_of_measurement;
      const days = (fresh?.daily?.[x.weight] || []).map((r) => ({ t: r.start, v: bhKg(r.mean, unit) }));
      const hours = fresh?.hourly?.[x.weight] || [];
      // The 24 h change: now against the hourly mean nearest to 24 hours ago.
      let delta = null;
      if (weight != null && hours.length) {
        const target = now - BH_DAY;
        const past = hours.reduce((a, b) => (Math.abs(b.start - target) < Math.abs(a.start - target) ? b : a));
        if (Math.abs(past.start - target) <= 3 * BH_HOUR) delta = weight - bhKg(past.mean, unit);
      }
      const tz = rcZone(h);
      const actRows = x.activity ? (fresh?.hourly?.[x.activity] || []).filter((r) => r.start >= rcDayStart(now, tz)) : [];
      const activity = x.activity ? Array.from({ length: 24 }, (_, k) => actRows.find((r) => rcParts(r.start, tz).h === k)?.mean ?? 0) : null;
      const act = bhNum(x.activity ? h.states[x.activity] : undefined);
      const ids = [x.weight, x.temperature, x.humidity].filter(Boolean);
      const offline = ids.length > 0 && ids.every((id) => bhNum(h.states[id]) == null);
      let alert = null;
      if (offline) alert = "offline";
      else if (delta != null && delta <= -drop) alert = "swarm";
      else if (tempC != null && tempC < broodMin) alert = "brood_cold";
      return {
        i,
        name: x.name || this._t("hive_n", { n: this._fmt(i + 1, 0) }),
        weightId: x.weight || null,
        tempId: x.temperature || null,
        humId: x.humidity || null,
        actId: x.activity || null,
        supers: x.supers,
        weighed: !!x.weight,
        weight,
        temp,
        tempUnit,
        hum,
        act,
        delta,
        days,
        activity,
        alert,
      };
    });
    const alerts = hives.filter((x) => x.alert);
    let state;
    if (!hives.length) state = "none";
    else if (alerts.length === hives.length && alerts.every((x) => x.alert === "offline")) state = "offline";
    else if (alerts.length) state = "check";
    else if (hives.some((x) => x.delta != null && x.delta > BH_FLOW)) state = "flow";
    else state = "ok";
    // Until a hive pill is tapped, the first hive needing a look is shown.
    if (!this._picked || this._sel == null || this._sel >= hives.length) this._sel = alerts[0]?.i ?? 0;
    const outSt = c.outside ? h.states[c.outside] : undefined;
    const outside = bhNum(outSt);
    const total = hives.some((x) => x.weight != null) ? hives.reduce((s, x) => s + (x.weight ?? 0), 0) : null;
    return { state, hives, alerts, sel: hives[this._sel], outside, outsideUnit: bhDeg(outSt), outsideId: c.outside || null, total, now, bees: hives.some((x) => x.alert !== "offline" && (x.act == null || x.act > 0)) };
  }

  _dark() {
    return !!this._hass.themes?.darkMode;
  }

  // The banner's night: forced by `illustration_theme`, else Home Assistant's dark theme alone.
  _night() {
    const theme = this._config.illustration_theme;
    if (theme === "night" || theme === "day") return theme === "night";
    return this._dark();
  }

  _animate() {
    if (this._config.animations === false) return false;
    try {
      return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return true;
    }
  }

  // Unique per card: the SVG ids of several cards on one page never clash.
  _id() {
    this._uid ||= Math.random().toString(36).slice(2, 8);
    return this._uid;
  }

  _status(m) {
    if (m.state === "check") return m.alerts.length > 1 ? this._t("st_check_many") : this._t("st_check", { name: m.alerts[0].name });
    return this._t(`st_${m.state === "none" ? "offline" : m.state}`);
  }

  // The illustrated header: the badge (the hive's icon, in the state's colour), the title and `sub` on the left, the
  // hives at the right, the grass strip edge to edge.
  _banner(m, sub, pill = "") {
    const c = this._config;
    const nav = c.navigation_path;
    const night = this._night();
    const scene = bhScene({ night, hives: m.hives, animate: this._animate(), uid: this._id(), bees: m.bees });
    const chip = pill ? `<span class="bpill" title="${rcEsc(pill)}" aria-label="${rcEsc(pill)}"><span class="bdot"></span><span class="bpt">${rcEsc(pill)}</span></span>` : "";
    return `
      <div class="banner${night ? " night" : ""}">
        ${bhHills(night)}
        <div class="head${nav ? " nav" : ""}"${nav ? ' role="link" tabindex="0"' : ""}>
          <div class="badge"><ha-icon icon="${BH_ICON}"></ha-icon></div>
          <div class="tt"><div class="trow"><div class="title">${rcEsc(c.title || this._t("title"))}</div>${chip}</div>${sub}</div>
        </div>
        <svg class="room" viewBox="0 0 230 80" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${scene}</svg>
        <div class="ground"></div>
      </div>`;
  }

  // The status pill's place, on the banner and on the classic header (see bhPlacePill).
  _fitPill() {
    for (const row of this.shadowRoot?.querySelectorAll?.(".trow") || []) {
      const banner = row.closest(".banner");
      bhPlacePill(banner || row.closest(".head"), row, banner?.querySelector(".ground"));
    }
  }

  _hives(n) {
    return this._tn("hives", n, { n: this._fmt(n, 0) });
  }

  // "2 hives · 14 °C outside", or for one hive its weight and change.
  _sub(m) {
    if (m.state === "none" || m.state === "offline") return "";
    const out = m.outside != null ? `<span class="sq"> · ${rcEsc(this._t("outside", { v: `${this._fmt(m.outside, 0)} ${m.outsideUnit}` }))}</span>` : "";
    if (m.hives.length === 1) {
      const x = m.hives[0];
      return `${rcEsc(this._kg(x.weight))}${x.delta != null ? `<span class="sq"> · ${rcEsc(this._t("d24", { v: this._delta(x.delta) }))}</span>` : out}`;
    }
    return `${rcEsc(this._hives(m.hives.length))}${out}`;
  }

  // An alert banner per hive needing a look; a tap selects that hive.
  _alerts(m) {
    return m.alerts
      .map((x) => {
        const [text, sub] = {
          swarm: [this._t("al_swarm", { name: x.name, v: `${this._fmt(Math.abs(x.delta), 1)} kg` }), this._t("al_swarm_sub")],
          brood_cold: [this._t("al_cold", { name: x.name, v: `${this._fmt(x.temp, 1)} ${x.tempUnit}` }), this._t("al_cold_sub")],
          offline: [this._t("al_offline", { name: x.name }), this._t("al_offline_sub")],
        }[x.alert];
        return `<button class="al a-${x.alert}" data-sel="${x.i}"><span class="ai"><ha-icon icon="mdi:beehive-outline"></ha-icon></span><span class="at"><b>${rcEsc(text)}</b><span>${rcEsc(sub)}</span></span></button>`;
      })
      .join("");
  }

  // The weight of the selected hive over 30 days: an area curve, the first day, the change and today.
  _weight(m) {
    if (this._config.show_history === false) return "";
    const x = m.sel;
    const pills =
      m.hives.length > 1
        ? `<span class="hps">${m.hives.map((y) => `<button class="hp${y.i === x.i ? " on" : ""}" data-sel="${y.i}" aria-pressed="${y.i === x.i}">${rcEsc(y.name)}${y.alert ? '<span class="hd"></span>' : ""}</button>`).join("")}</span>`
        : "";
    const head = `<div class="rh"><span>${rcEsc(this._t("weight_30"))}</span>${pills}</div>`;
    const pts = x.days.filter((d) => d.v != null);
    if (pts.length < 3) return `<div class="box ws">${head}<div class="hint">${rcEsc(this._t("no_history"))}</div></div>`;
    const lo = Math.min(...pts.map((d) => d.v));
    const hi = Math.max(...pts.map((d) => d.v));
    const W = 300;
    const H = 56;
    const xy = pts.map((d, k) => [(k / (pts.length - 1)) * W, H - 4 - ((d.v - lo) / (hi - lo || 1)) * (H - 12)]);
    const line = xy.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(" ");
    const change = pts.at(-1).v - pts[0].v;
    return `<div class="box ws">${head}<button class="curve" data-id="${rcEsc(x.weightId || "")}" aria-label="${rcEsc(this._t("weight_30"))}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,${H} ${line} ${W},${H}" class="ar"/><polyline points="${line}" class="ln"/></svg></button><div class="cl"><span>${rcEsc(this._date(pts[0].t))}</span><span>${rcEsc(this._delta(change))}</span><span>${rcEsc(this._t("today"))}</span></div></div>`;
  }

  // The selected hive's key figures: weight, 24 h change, brood temperature, humidity.
  _figures(m) {
    const x = m.sel;
    const fig = (label, value, id, cls = "") => `<button class="xt${cls}"${id ? ` data-id="${rcEsc(id)}"` : ""}><span class="xl">${rcEsc(this._t(label))}</span><span class="xv">${rcEsc(value)}</span></button>`;
    const dcls = x.delta == null ? "" : x.alert === "swarm" ? " bad" : x.delta > BH_FLOW ? " good" : "";
    return `<div class="tiles">${fig("f_weight", this._kg(x.weight), x.weightId)}${fig("f_24h", this._delta(x.delta), x.weightId, dcls)}${fig("f_brood", x.temp == null ? "—" : `${this._fmt(x.temp, 1)} ${x.tempUnit}`, x.tempId, x.alert === "brood_cold" ? " bad" : "")}${fig("f_humidity", x.hum == null ? "—" : `${this._fmt(x.hum, 0)} %`, x.humId)}</div>`;
  }

  // The bees' activity of the day: the hourly means, the current hour highlighted.
  _activity(m) {
    const x = m.sel;
    if (this._config.show_activity === false || !x.activity) return "";
    const max = Math.max(...x.activity, 0.001);
    const hour = rcParts(m.now, rcZone(this._hass)).h;
    const bars = x.activity.map((v, k) => `<span class="ab${k === hour ? " now" : ""}" style="height:${Math.max(3, Math.round((v / max) * 40))}px" title="${String(k).padStart(2, "0")}:00 · ${rcEsc(this._fmt(v, 0))}"></span>`).join("");
    return `<div class="box ac"><div class="rh"><span>${rcEsc(this._t("activity_today"))}</span>${x.act != null ? `<span>${rcEsc(this._t("per_hour", { v: this._fmt(x.act, 0) }))}</span>` : ""}</div><button class="abs" data-id="${rcEsc(x.actId)}">${bars}</button><div class="cl"><span>00:00</span><span>12:00</span><span>23:00</span></div></div>`;
  }

  _draw(m) {
    const c = this._config;
    const status = this._status(m);
    const parts = [m.state, m.hives.map((x) => [x.name, x.weight, x.temp, x.hum, x.act, x.delta, x.alert, x.days, x.activity, x.supers]), m.outside, this._sel, rcParts(m.now, rcZone(this._hass)).h, this._night(), this._dark()];
    if (!this._changed(parts)) return;
    const sub = this._sub(m);
    const subHtml = c.show_subtitle !== false && sub ? `<div class="subt">${sub}</div>` : "";
    const head =
      c.illustration !== false
        ? this._banner(m, subHtml, m.state === "none" ? "" : status)
        : `<div class="head${c.navigation_path ? " nav" : ""}"${c.navigation_path ? ' role="link" tabindex="0"' : ""}>
            <div class="badge"><ha-icon icon="${BH_ICON}"></ha-icon></div>
            <div class="tt"><div class="trow"><div class="title">${rcEsc(c.title || this._t("title"))}</div>${m.state === "none" ? "" : `<span class="pill" title="${rcEsc(status)}" aria-label="${rcEsc(status)}"><span class="pt">${rcEsc(status)}</span></span>`}</div>${subHtml}</div>
          </div>`;
    const dk = this._dark() ? " dk" : "";
    if (m.state === "none" || m.state === "offline") {
      this._paint(m.state, `${head}${m.state === "offline" ? this._alerts(m) : `<div class="box hint">${rcEsc(this._t("no_hive"))}</div>`}`, "", dk);
      this._fitPill();
      return;
    }
    this._paint(m.state, head + this._alerts(m) + this._weight(m) + this._figures(m) + this._activity(m), "", dk);
    this._fitPill();
  }

  _bindAfter(root) {
    for (const b of root.querySelectorAll("[data-id]") || []) if (b.dataset.id) b.addEventListener("click", () => rcMoreInfo(this, b.dataset.id));
    for (const b of root.querySelectorAll("[data-sel]") || [])
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this._sel = Number(b.dataset.sel);
        this._picked = true;
        this._sig = null;
        this._render();
      });
  }

  static styles = `
    ha-card.lvl-ok, ha-card.lvl-flow { --c: #2f9e44; }
    ha-card.lvl-check { --c: #e8590c; }
    ha-card.lvl-offline, ha-card.lvl-none { --c: var(--rc-idle); }
    :host { --bh-honey: #c99000; --bh-warn: #e8590c; }
    .tt { flex: 1 1 0; min-width: 5ch; display: flex; flex-direction: column; }
    .tt .title { flex: none; }
    .subt { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    :host([hide-title]) .head .tt { visibility: hidden; }
    .box { margin-top: 10px; border-radius: 10px; padding: 10px 12px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .hint { font-size: 13px; color: var(--secondary-text-color); }
    .rh { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 26px; font-size: 12px; color: var(--secondary-text-color); margin-bottom: 6px; }
    .rh > span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; letter-spacing: .02em; }
    .hps { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; min-width: 0; }
    .hp { all: unset; cursor: pointer; position: relative; display: inline-flex; align-items: center; gap: 5px; box-sizing: border-box; min-height: 26px; padding: 0 10px;
          border-radius: 999px; font-size: 12px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap;
          border: 1px solid color-mix(in srgb, var(--primary-text-color) 18%, transparent); }
    .hp:hover { background: color-mix(in srgb, var(--bh-honey) 8%, transparent); }
    .hp.on { color: color-mix(in srgb, var(--bh-honey) 60%, var(--primary-text-color)); border-color: color-mix(in srgb, var(--bh-honey) 45%, transparent); background: color-mix(in srgb, var(--bh-honey) 8%, transparent); }
    .hp:focus-visible, .al:focus-visible, .xt:focus-visible, .curve:focus-visible, .abs:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .hd { width: 7px; height: 7px; border-radius: 50%; background: var(--bh-warn); }
    .al { all: unset; cursor: pointer; box-sizing: border-box; width: 100%; margin-top: 10px; display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 10px;
          --k: var(--bh-warn); background: color-mix(in srgb, var(--k) 10%, transparent); border: 1px solid color-mix(in srgb, var(--k) 35%, transparent); }
    .al.a-offline { --k: var(--rc-idle); }
    .ai { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: var(--k); background: color-mix(in srgb, var(--k) 16%, transparent); }
    .ai ha-icon { --mdc-icon-size: 18px; }
    .at { display: flex; flex-direction: column; min-width: 0; font-size: 12px; color: color-mix(in srgb, var(--k) 55%, var(--primary-text-color)); }
    .at b { font-size: 13px; font-weight: 600; color: var(--primary-text-color); }
    .curve, .abs { all: unset; cursor: pointer; display: block; width: 100%; }
    .curve svg { display: block; width: 100%; height: 56px; }
    .curve .ar { fill: color-mix(in srgb, var(--bh-honey) 14%, transparent); }
    .curve .ln { fill: none; stroke: var(--bh-honey); stroke-width: 2; vector-effect: non-scaling-stroke; }
    .cl { display: flex; justify-content: space-between; gap: 8px; margin-top: 4px; font-size: 11px; color: var(--secondary-text-color); }
    .tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 10px; }
    .xt { all: unset; cursor: pointer; min-width: 0; border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; box-sizing: border-box;
          background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .xt:not([data-id]) { cursor: default; }
    .xl { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .xv { font-size: 15px; font-weight: 600; line-height: 1.2; color: var(--primary-text-color); overflow-wrap: anywhere; }
    .xt.good .xv { color: color-mix(in srgb, #2f9e44 70%, var(--primary-text-color)); }
    .xt.bad .xv { color: color-mix(in srgb, var(--bh-warn) 75%, var(--primary-text-color)); }
    .abs { display: flex; align-items: flex-end; gap: 2px; height: 40px; }
    .ab { flex: 1 1 0; min-width: 2px; border-radius: 2px 2px 1px 1px; background: color-mix(in srgb, var(--bh-honey) 40%, transparent); }
    .ab.now { background: var(--bh-honey); }
    @container (max-width: 340px) {
      .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .rh { flex-wrap: wrap; }
    }
    /* Illustrated header (banner): 90 px, edge to edge, the title over the sky at the left, the hives at the right,
       a 10 px grass strip at the bottom. The badge's icon is in the state's colour, grey when idle, by day and night. */
    .banner { position: relative; display: flex; height: 90px; margin: -12px -12px 0; overflow: hidden; background: linear-gradient(#cfe2f4, #f1f6fa);
              --bt: #0d2a45; --bs: #3b5b78; --ic: color-mix(in srgb, var(--c) 85%, #10283f); --sw: min(230px, 60%); }
    .banner.night { background: linear-gradient(#0d1729, #22344f); --bt: #fff; --bs: rgba(255,255,255,.78); --ic: color-mix(in srgb, var(--c) 72%, #fff); }
    .lvl-offline .banner, .lvl-none .banner { --ic: #6b7680; }
    .lvl-offline .banner.night, .lvl-none .banner.night { --ic: #a7b0b8; }
    .banner .hills { position: absolute; left: 0; right: 0; bottom: 10px; width: 100%; height: 80px; }
    .banner .head { position: relative; z-index: 1; flex: 1; min-width: 0; height: 80px; box-sizing: border-box;
                    padding: 0 calc(var(--sw) + 4px) 0 14px; flex-wrap: nowrap; }
    .banner .head::after { content: none; }
    .banner .badge { position: relative; color: var(--ic); background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px rgba(13,42,69,.12); }
    .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
    .banner .title { color: var(--bt); }
    .banner .subt { color: var(--bs); font-size: 13px; }
    .banner .room { position: absolute; right: 0; bottom: 10px; width: var(--sw); height: calc(80px * var(--sk, 1)); }
    .banner .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; background: #7fb05a; box-shadow: inset 0 2px 0 #a6cf82; }
    .banner.night .ground { background: #2c4a33; box-shadow: inset 0 2px 0 #3a5c40; }
    /* The mini card's expand / collapse button: 24 px, frosted, 5 px from the banner's top right corner. */
    .banner .zoom { position: absolute; z-index: 2; top: 5px; right: 5px; width: 24px; height: 24px; margin: 0; color: #33506b;
                    background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
    .banner.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
    .banner .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
    .banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
    .banner .tt { min-width: 0; flex: 1 1 auto; }
    /* Status pill right after the title (see bhPlacePill). */
    .trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .trow > .title { flex: 0 1 auto; min-width: 0; }
    .trow > .bpill, .trow > .pill { flex: none; max-width: none; }
    :host([hide-title]) .trow .title { visibility: hidden; }
    .head:has(.trow) { flex-wrap: nowrap; }
    .head:has(.trow)::after { content: none; }
    .bpill { display: inline-flex; align-items: center; gap: 4px; min-width: 0; box-sizing: border-box; overflow: hidden;
             white-space: nowrap; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; line-height: 16px;
             background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
    .banner.night .bpill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
    .bdot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
    .bpt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    [data-wrap] .trow { display: contents; }
    [data-wrap] .trow > .bpill, [data-wrap] .trow > .pill { order: 9; align-self: flex-start; max-width: 100%; margin-top: 3px; }
    .banner[data-wrap] .trow > .bpill { max-width: calc(100cqw - 80px); }
    [data-wrap] .subt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    [data-dot] .bpill { padding: 0; background: none; }
    [data-dot] .bpt, [data-dot] .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    [data-dot] .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
    [data-dot] .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    @container (max-width: 200px) {
      .bpill { padding: 0; background: none; }
      .bpt, .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
      .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    }
    /* The mini card: the banner alone, its readings as chips over the sky. */
    ha-card.bn { padding: 0; }
    ha-card.bn > .banner { margin: 0; --sw: min(230px, 50%); }
    /* Narrower cards: the scene is drawn smaller (75 %, 62 %, then 50 % of its height, its left part cropped). */
    @container (max-width: 420px) { .banner, ha-card.bn > .banner { --sw: 172px; --sk: .75; } }
    @container (max-width: 340px) { .banner, ha-card.bn > .banner { --sw: 128px; --sk: .62; } .banner .subt .sq { display: none; } }
    @container (max-width: 260px) { .banner, ha-card.bn > .banner { --sw: 80px; --sk: .5; } }
    /* The chips that do not fit wrap to a second line, hidden: never a chip cut to "R…". */
    .banner .rs { display: flex; flex-wrap: wrap; gap: 4px; height: 20px; margin: 3px 0 0 -2px; min-width: 0; overflow: hidden; }
    .banner .r { flex: none; line-height: 20px; padding: 0 7px; color: var(--bt); background: rgba(255,255,255,.62); }
    .banner .r.warn { color: color-mix(in srgb, var(--bh-warn) 70%, var(--bt)); }
    .banner.night .r { background: rgba(10,20,40,.4); }
  `;
}

// ── Editor ───────────────────────────────────────────────────────────────────
const bhSchema = (booleans) => (lang) => [
  { name: "title", selector: { text: {} } },
  { name: "area", selector: { area: {} } },
  { name: "weight", selector: { entity: { domain: "sensor" } } },
  { name: "temperature", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
  { name: "humidity", selector: { entity: { domain: "sensor", device_class: "humidity" } } },
  { name: "activity", selector: { entity: { domain: "sensor" } } },
  { name: "supers", selector: { number: { min: 0, max: BH_MAX_SUPERS, step: 1, mode: "box" } } },
  { name: "outside", selector: { entity: { domain: "sensor", device_class: "temperature" } } },
  { name: "swarm_drop", selector: { number: { min: 0.2, max: 10, step: 0.1, mode: "box", unit_of_measurement: "kg" } } },
  { name: "brood_min", selector: { number: { min: 20, max: 36, step: 0.5, mode: "box", unit_of_measurement: "°C" } } },
  { name: "navigation_path", selector: { navigation: {} } },
  ...rcBooleans(...booleans),
  {
    name: "illustration_theme",
    selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((value) => ({ value, label: rcT(BH_I18N, lang, `ed_theme_${value}`) })) } },
  },
  ...rcAdvanced(BH_I18N, lang, "language"),
];

const BH_HELPERS = ["title", "area", "weight", "activity", "supers", "swarm_drop", "brood_min", "zoom", "language"];

const BeehiveCardEditor = rcEditor({
  card: BeehiveCard,
  helpers: BH_HELPERS,
  schema: bhSchema(["show_title", "show_subtitle", "illustration", "show_history", "show_activity", "animations"]),
});

rcRegister(BeehiveCard, BeehiveCardEditor, "Beehive Card", "The apiary, illustrated: each hive's weight over 30 days, its 24 h change, brood temperature, humidity and activity, with swarm alerts");

// ── Mini card ────────────────────────────────────────────────────────────────
// The apiary on the banner alone: the weight (one hive) or the total weight (several), the 24 h change and the alert as
// chips; the zoom button opens the full card in place.
class BeehiveMiniCard extends rcMini(BeehiveCard, "beehive-mini-card", "") {
  getCardSize() {
    return this._zoomed ? super.getCardSize() : 2;
  }

  _drawMini(m) {
    const night = this._night();
    if (!this._changed(["mini", m.state, m.hives.map((x) => [x.weight, x.delta, x.alert, x.act, x.supers]), night, this._dark()])) return;
    const status = this._status(m);
    const chip = (text, id, warn) => `<button class="r${warn ? " warn" : ""}"${id ? ` data-id="${rcEsc(id)}"` : ""} title="${rcEsc(text)}"><span>${rcEsc(text)}</span></button>`;
    let chips = "";
    if (m.state === "none") chips = chip(this._t("no_hive"));
    else if (m.state !== "offline") {
      const one = m.hives.length === 1 ? m.hives[0] : null;
      const lead = m.alerts.find((x) => x.alert !== "offline") || one || m.sel;
      chips = [
        one ? chip(this._kg(one.weight), one.weightId) : m.total != null && chip(`${this._kg(m.total)} · ${this._hives(m.hives.length)}`, m.sel.weightId),
        lead?.delta != null && chip(this._t("d24", { v: this._delta(lead.delta) }), lead.weightId, lead.alert === "swarm"),
        m.alerts.length > 0 && !one && chip(this._t(`ch_${m.alerts[0].alert}`, { name: m.alerts[0].name }), m.alerts[0].weightId, true),
      ]
        .filter(Boolean)
        .join("");
    }
    const c = this._config;
    if (c.illustration !== false)
      this.shadowRoot.innerHTML = `<style>${RC_BASE_STYLES}${this.constructor.styles}</style>
      <ha-card class="lvl-${m.state} bn${this._dark() ? " dk" : ""}">${this._banner(m, chips ? `<div class="rs">${chips}</div>` : "", m.state === "none" ? "" : status)}</ha-card>`;
    else this._paintMini({ level: m.state, icon: BH_ICON, status: m.state === "none" ? "" : status, chips, cls: this._dark() ? " dk" : "", bindChips: false, title: c.title || this._t("title") });
    const root = this.shadowRoot;
    if (c.illustration !== false && c.navigation_path) rcBindNav(root.querySelector(".head"), c.navigation_path);
    for (const el of root.querySelectorAll(".r[data-id]")) if (el.dataset.id) el.addEventListener("click", () => rcMoreInfo(this, el.dataset.id));
    this._fitPill();
  }
}

const BeehiveMiniCardEditor = rcEditor({
  card: BeehiveMiniCard,
  helpers: BH_HELPERS,
  schema: bhSchema(["show_title", "show_subtitle", "illustration", "show_history", "show_activity", "animations", "zoom"]),
});

rcRegister(BeehiveMiniCard, BeehiveMiniCardEditor, "Beehive Mini Card", "The apiary on one banner: the weight, the 24 h change and the alerts, with a zoom to the full card");

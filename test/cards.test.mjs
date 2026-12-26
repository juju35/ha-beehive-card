import assert from "node:assert/strict";
import { test } from "node:test";
import { HIVES, makeHass } from "./hass.mjs";
import { fakeNode, load } from "./load.mjs";

const NOW = new Date(2026, 10, 22, 15, 30).getTime();
const bh = load({ now: NOW });
const { cards } = bh;
const json = (v) => JSON.parse(JSON.stringify(v));
const settle = () => new Promise((r) => setTimeout(r, 0));

// A card whose shadow root answers every selector with nodes recording their click listeners; the statistics fetched
// (callWS) before the test reads it.
const make = async (tag, config, hass = makeHass({ now: NOW })) => {
  const card = new cards[tag]();
  card.attachShadow();
  const nodes = {};
  // No <ha-card> yet at each draw: the whole card is written, for the tests to read.
  card.shadowRoot.querySelector = (s) => (s === "ha-card" ? null : (nodes[s] ||= fakeNode()));
  card.setConfig({ type: `custom:${tag}`, ...config });
  card.hass = hass;
  await settle();
  await settle();
  return card;
};
const html = (card) => card.shadowRoot.innerHTML;

test("both cards are registered, with their editors and a picker entry", () => {
  for (const tag of ["beehive-card", "beehive-mini-card"]) {
    assert.ok(bh.customElements.get(tag), tag);
    assert.ok(bh.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.deepEqual(json(bh.window.customCards.map((c) => c.type)), ["beehive-card", "beehive-mini-card"]);
});

test("weights in kg, g or lb", () => {
  assert.equal(bh.bhKg(42, "kg"), 42);
  assert.equal(bh.bhKg(42000, "g"), 42);
  assert.equal(Math.round(bh.bhKg(100, "lb") * 100) / 100, 45.36);
  assert.equal(bh.bhKg(null, "kg"), null);
});

test("discovery: one hive per device holding a weight sensor, in the area or named like a hive", () => {
  const h = makeHass({ now: NOW });
  const found = json(bh.bhDiscover(h, "apiary"));
  assert.equal(found.length, 2);
  assert.deepEqual(found[0], { weight: "sensor.lavender_weight", temperature: "sensor.lavender_temperature", humidity: "sensor.lavender_humidity", activity: "sensor.lavender_bee_activity", name: "Lavender" });
  assert.equal(found[1].activity, undefined, "a diagnostic battery is no activity sensor");
  assert.equal(json(bh.bhDiscover(h)).length, 2, "named like a hive, without an area");
  assert.equal(json(cards["beehive-card"].getStubConfig(h)).hives.length, 2);
  assert.deepEqual(json(bh.bhHives(h, { weight: "sensor.lavender_weight" })), [{ weight: "sensor.lavender_weight" }]);
});

test("a healthy apiary: the nectar flow, the weight curve, the key figures and the day's activity", async () => {
  const card = await make("beehive-card", HIVES);
  const m = card._collect();
  assert.equal(m.state, "flow");
  assert.equal(m.hives.length, 2);
  assert.equal(Math.round(m.hives[0].delta * 10) / 10, 0.4);
  assert.equal(m.hives[0].days.length, 30);
  assert.equal(m.hives[0].activity.length, 24);
  const out = html(card);
  assert.match(out, /lvl-flow/);
  assert.match(out, /Nectar flow/);
  assert.match(out, /2 hives/);
  assert.match(out, /14 °C outside/);
  assert.match(out, /Weight · 30 days/);
  assert.match(out, /\+0\.4 kg/);
  assert.match(out, /34\.8 °C/);
  assert.match(out, /Activity · today/);
  assert.match(out, /class="ab now"/);
  assert.doesNotMatch(out, /class="al /, "no alert banner");
  assert.ok(card._hass.ws.some((w) => w.period === "day") && card._hass.ws.some((w) => w.period === "hour"));
});

test("a swarm: the alert banner, the pill, the hive selected and its mark in the scene", async () => {
  const card = await make("beehive-card", HIVES, makeHass({ now: NOW, scene: "swarm" }));
  const m = card._collect();
  assert.equal(m.state, "check");
  assert.equal(m.hives[1].alert, "swarm");
  assert.equal(m.sel.i, 1, "the hive needing a look is selected");
  const out = html(card);
  assert.match(out, /Check Orchard/);
  assert.match(out, /Orchard lost 1\.8 kg in 24 h/);
  assert.match(out, /Possible swarm/);
  assert.match(out, /class="mark"/);
  assert.match(out, /−1\.8 kg/);
  assert.doesNotMatch(out, /Activity · today/, "the second hive has no counter");
});

test("the hive pills switch the selection; shown again, back to the hive needing a look", async () => {
  const card = await make("beehive-card", HIVES, makeHass({ now: NOW, scene: "swarm" }));
  card._sel = 0;
  card._picked = true;
  card._sig = null;
  card._render();
  assert.match(html(card), /class="hp on" data-sel="0"/);
  card.connectedCallback();
  card._render();
  assert.equal(card._sel, 1);
});

test("a cold brood and a hive that does not answer", async () => {
  const card = await make("beehive-card", HIVES, makeHass({ now: NOW, scene: "cold" }));
  assert.equal(card._collect().hives[1].alert, "brood_cold");
  assert.match(html(card), /Orchard: brood at 29\.0 °C/);
  const h = makeHass({ now: NOW });
  for (const id of ["sensor.orchard_weight", "sensor.orchard_temperature", "sensor.orchard_humidity"]) h.states[id].state = "unavailable";
  const off = await make("beehive-card", HIVES, h);
  assert.equal(off._collect().hives[1].alert, "offline");
  assert.match(html(off), /Orchard does not answer/);
  for (const id of ["sensor.lavender_weight", "sensor.lavender_temperature", "sensor.lavender_humidity"]) h.states[id].state = "unavailable";
  const none = await make("beehive-card", HIVES, h);
  assert.equal(none._collect().state, "offline");
});

test("a °F brood sensor: shown in °F, compared with brood_min in °C", async () => {
  const h = makeHass({ now: NOW });
  const st = h.states["sensor.orchard_temperature"];
  // 93.2 °F is 34 °C: a warm brood; 84.2 °F is 29 °C: too cold.
  h.states["sensor.orchard_temperature"] = { ...st, state: "93.2", attributes: { ...st.attributes, unit_of_measurement: "°F" } };
  const warm = await make("beehive-card", HIVES, h);
  assert.notEqual(warm._collect().hives[1].alert, "brood_cold");
  h.states["sensor.orchard_temperature"] = { ...st, state: "84.2", attributes: { ...st.attributes, unit_of_measurement: "°F" } };
  const cold = await make("beehive-card", HIVES, h);
  assert.equal(cold._collect().hives[1].alert, "brood_cold");
  assert.match(html(cold), /84\.2 °F/);
});

test("one hive from the flat options, and an empty card that says what to set", async () => {
  const card = await make("beehive-card", { weight: "sensor.lavender_weight", temperature: "sensor.lavender_temperature" });
  assert.match(html(card), /42\.6 kg/);
  assert.match(html(card), /\+0\.4 kg \/ 24 h/);
  const empty = await make("beehive-card", {}, { ...makeHass({ now: NOW }), states: {} });
  assert.match(html(empty), /No hive found/);
});

test("night: the dark theme or illustration_theme, and no bee flies", async () => {
  const h = makeHass({ now: NOW, themes: { darkMode: true } });
  const card = await make("beehive-card", HIVES, h);
  assert.match(html(card), /banner night/);
  assert.doesNotMatch(html(card), /class="bee"/);
  const day = await make("beehive-card", { ...HIVES, illustration_theme: "day" }, h);
  assert.match(html(day), /class="bee"/);
  const still = await make("beehive-card", { ...HIVES, illustration_theme: "day", animations: false }, h);
  assert.doesNotMatch(html(still), /animateTransform/);
});

test("the scene: as many hives as configured (three at most), their supers and scales", () => {
  const svg = bh.bhScene({ night: false, hives: [{ supers: 4, weighed: true }, { supers: 0 }, {}, {}], animate: false, uid: "t", bees: false });
  assert.equal((svg.match(/rx="1.4" fill="#b07f22"/g) || []).length, 5 + 1 + 3, "4 supers + brood, brood, 2 supers + brood");
  assert.equal((svg.match(/fill="#5fd068"/g) || []).length, 1, "one scale");
});

test("the mini card: weight, 24 h change and the alert as chips; the zoom shows the full card", async () => {
  const card = await make("beehive-mini-card", HIVES, makeHass({ now: NOW, scene: "swarm" }));
  const out = html(card);
  assert.match(out, /ha-card class="lvl-check bn/);
  assert.match(out, /73\.8 kg · 2 hives/);
  assert.match(out, /−1\.8 kg \/ 24 h/);
  assert.match(out, /Orchard: swarm\?/);
  card._zoomed = true;
  card._sig = null;
  card._render();
  assert.match(html(card), /Weight · 30 days/);
});

test("the editor writes only what differs from the defaults", () => {
  const ed = new (bh.customElements.get("beehive-card-editor"))();
  let sent;
  ed.dispatchEvent = (ev) => (sent = ev.detail.config);
  ed.setConfig({ type: "custom:beehive-card" });
  ed.hass = makeHass({ now: NOW });
  const form = ed.children[0];
  const names = json(form.schema).flatMap((s) => (s.schema ? s.schema.map((x) => x.name) : [s.name]));
  for (const n of ["weight", "temperature", "humidity", "activity", "supers", "outside", "swarm_drop", "brood_min", "area", "illustration_theme", "language"]) assert.ok(names.includes(n), n);
  form.listeners["value-changed"]({ detail: { value: { type: "custom:beehive-card", swarm_drop: 1.5, weight: "sensor.lavender_weight", animations: true } } });
  assert.deepEqual(json(sent), { type: "custom:beehive-card", weight: "sensor.lavender_weight" });
  const mini = new (bh.customElements.get("beehive-mini-card-editor"))();
  mini.setConfig({ type: "custom:beehive-mini-card" });
  mini.hass = makeHass({ now: NOW });
  assert.ok(json(mini.children[0].schema).some((s) => s.name === "zoom"));
});

test("every language has every key of English, and no other", () => {
  const en = Object.keys(bh.BH_I18N.en).sort();
  for (const [lang, table] of Object.entries(bh.BH_I18N)) assert.deepEqual(Object.keys(table).sort(), en, lang);
  assert.equal(Object.keys(bh.BH_I18N).length, 22);
});

test("plurals of the hives in Polish and Russian", async () => {
  for (const [language, n, text] of [["pl", 2, "2 ule"], ["pl", 5, "5 uli"], ["ru", 2, "2 улья"], ["ru", 5, "5 ульев"], ["en", 1, "1 hive"]]) {
    const card = await make("beehive-card", { ...HIVES, language });
    assert.equal(card._hives(n), text);
  }
});

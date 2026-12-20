// The mock apiary of the screenshots and animations: two hives on scales (Lavender and Orchard: weight, brood
// temperature, humidity, an entrance counter on the first) and an outside temperature, with the recorder's daily and
// hourly statistics. The clock is fixed, so that a capture only changes when the card does.
const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: "2026-05-22T00:00:00Z" });

const NOW = new Date(2026, 4, 22, 15, 30).getTime();
const H = 3.6e6;
const day = (offset) => new Date(2026, 4, 22 + offset).getTime();

// `scene`: healthy (a nectar flow), swarm (the second hive lost 1.8 kg in 24 hours), cold (its brood at 29 °C),
// one (a single hive, three supers), three (three hives), offline (no sensor answers).
const HIVES = {
  lavender: { name: "Lavender", now: 42.6, from: 36, act: true, supers: 2 },
  orchard: { name: "Orchard", now: 33.0, from: 32, supers: 1 },
  meadow: { name: "Meadow", now: 38.4, from: 35.5, supers: 2 },
};
const SCENES = {
  healthy: ["lavender", "orchard"],
  swarm: ["lavender", "orchard"],
  cold: ["lavender", "orchard"],
  one: ["lavender"],
  three: ["lavender", "orchard", "meadow"],
  offline: ["lavender", "orchard"],
};

// The statistics the card asks for: the daily means of the weights over 30 days, the hourly means since yesterday.
export const pageScript = () => `(() => {
  const N = ${NOW};
  const R = Date;
  window.Date = class extends R {
    constructor(...a) { super(...(a.length ? a : [N])); }
    static now() { return N; }
  };
  window.__ws = async function (msg) {
    if (msg.type !== "recorder/statistics_during_period") return null;
    const s = this.__ws?.series || {};
    const out = {};
    for (const id of msg.statistic_ids) {
      const f = s[id];
      if (!f) continue;
      if (msg.period === "day") out[id] = f.daily;
      else {
        const start = new R(msg.start_time).getTime();
        out[id] = f.hourly.filter((r) => r.start >= start);
      }
    }
    return out;
  };
})();`;

export const setup = (s) => {
  const keys = SCENES[s.scene] || SCENES.healthy;
  const states = {};
  const entities = {};
  const series = {};
  const hives = keys.map((k, i) => {
    const v = HIVES[k];
    const swarm = s.scene === "swarm" && k === "orchard";
    const weight = swarm ? 31.2 : v.now;
    const off = s.scene === "offline";
    const id = (x) => `sensor.${k}_${x}`;
    states[id("weight")] = st(id("weight"), off ? "unavailable" : String(weight), { unit_of_measurement: "kg", device_class: "weight", friendly_name: `${v.name} hive weight` });
    states[id("temperature")] = st(id("temperature"), off ? "unavailable" : s.scene === "cold" && k === "orchard" ? "29.0" : (34.8 + i * 0.3).toFixed(1), { unit_of_measurement: "°C", device_class: "temperature" });
    states[id("humidity")] = st(id("humidity"), off ? "unavailable" : String(61 - i * 3), { unit_of_measurement: "%", device_class: "humidity" });
    for (const x of ["weight", "temperature", "humidity"]) entities[id(x)] = { entity_id: id(x), platform: "esphome", device_id: k };
    // A steady gain over 30 days (a little noise, the same at every run), the last 24 hours hour by hour.
    const daily = Array.from({ length: 30 }, (_, d) => ({ start: day(d - 29), end: day(d - 28), mean: Math.round((v.from + ((v.now - v.from) * d) / 29 + 0.15 * Math.sin(d * 1.7)) * 100) / 100 }));
    const hourly = Array.from({ length: 26 }, (_, hh) => {
      const t = NOW - (26 - hh) * H;
      const ago = (NOW - t) / H;
      return { start: t, end: t + H, mean: swarm && ago > 3 ? 33.0 : Math.round((v.now - (k === "lavender" ? 0.4 : 0.05) * (ago / 24)) * 100) / 100 };
    });
    series[id("weight")] = { daily, hourly };
    const hive = { name: v.name, weight: id("weight"), temperature: id("temperature"), humidity: id("humidity"), supers: s.scene === "one" ? 3 : v.supers };
    if (v.act) {
      states[id("activity")] = st(id("activity"), off ? "unavailable" : "1240", { unit_of_measurement: "bees/h" });
      entities[id("activity")] = { entity_id: id("activity"), platform: "esphome", device_id: k };
      const midnight = new Date(2026, 4, 22).getTime();
      series[id("activity")] = { hourly: Array.from({ length: 16 }, (_, hh) => ({ start: midnight + hh * H, end: midnight + (hh + 1) * H, mean: Math.max(0, Math.round(1300 * Math.sin((Math.PI * (hh - 6)) / 14))) })) };
      hive.activity = id("activity");
    }
    return hive;
  });
  states["sensor.outside_temperature"] = st("sensor.outside_temperature", "14", { unit_of_measurement: "°C", device_class: "temperature" });
  return {
    hass: { language: "en", locale: { language: "en" }, entities, states, __ws: { series } },
    config: { hives, outside: "sensor.outside_temperature", ...s.config },
    open: s.open,
  };
};

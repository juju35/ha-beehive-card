// A mock Home Assistant with an apiary of two hives on scales (Lavender and Orchard, a device each: weight, brood
// temperature, humidity; an entrance counter on the first), an outside temperature, and callWS answering the recorder's
// daily and hourly statistics. `scene`: healthy (the first hive gaining weight: a nectar flow), swarm (the second lost
// 1.8 kg in 24 hours), cold (the second's brood at 29 °C).
const st = (entity_id, state, attributes = {}) => ({ entity_id, state, attributes, last_changed: "2026-11-22T00:00:00Z" });

export const midnight = (now, offset = 0) => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return d.getTime();
};

export const makeHass = ({ now, scene = "healthy", ws = true, ...overrides } = {}) => {
  const swarm = scene === "swarm";
  const w1 = 42.6;
  const w2 = swarm ? 31.2 : 33.0;
  const hass = {
    language: "en",
    locale: { language: "en" },
    areas: { apiary: { area_id: "apiary", name: "Apiary" } },
    devices: {
      hive1: { id: "hive1", name: "Lavender", area_id: "apiary" },
      hive2: { id: "hive2", name: "Orchard", area_id: "apiary" },
    },
    entities: {
      "sensor.lavender_weight": { platform: "esphome", device_id: "hive1" },
      "sensor.lavender_temperature": { platform: "esphome", device_id: "hive1" },
      "sensor.lavender_humidity": { platform: "esphome", device_id: "hive1" },
      "sensor.lavender_bee_activity": { platform: "esphome", device_id: "hive1" },
      "sensor.orchard_weight": { platform: "esphome", device_id: "hive2" },
      "sensor.orchard_temperature": { platform: "esphome", device_id: "hive2" },
      "sensor.orchard_humidity": { platform: "esphome", device_id: "hive2" },
      "sensor.orchard_battery": { platform: "esphome", device_id: "hive2", entity_category: "diagnostic" },
    },
    states: {
      "sensor.lavender_weight": st("sensor.lavender_weight", String(w1), { unit_of_measurement: "kg", device_class: "weight", friendly_name: "Lavender hive weight" }),
      "sensor.lavender_temperature": st("sensor.lavender_temperature", "34.8", { unit_of_measurement: "°C", device_class: "temperature", friendly_name: "Lavender brood temperature" }),
      "sensor.lavender_humidity": st("sensor.lavender_humidity", "61", { unit_of_measurement: "%", device_class: "humidity", friendly_name: "Lavender humidity" }),
      "sensor.lavender_bee_activity": st("sensor.lavender_bee_activity", "1240", { unit_of_measurement: "bees/h", friendly_name: "Lavender bee activity" }),
      "sensor.orchard_weight": st("sensor.orchard_weight", String(w2), { unit_of_measurement: "kg", device_class: "weight", friendly_name: "Orchard hive weight" }),
      "sensor.orchard_temperature": st("sensor.orchard_temperature", scene === "cold" ? "29.0" : "35.1", { unit_of_measurement: "°C", device_class: "temperature", friendly_name: "Orchard brood temperature" }),
      "sensor.orchard_humidity": st("sensor.orchard_humidity", "58", { unit_of_measurement: "%", device_class: "humidity", friendly_name: "Orchard humidity" }),
      "sensor.orchard_battery": st("sensor.orchard_battery", "80", { unit_of_measurement: "%", device_class: "battery" }),
      "sensor.outside_temperature": st("sensor.outside_temperature", "14", { unit_of_measurement: "°C", device_class: "temperature", friendly_name: "Outside temperature" }),
    },
    calls: [],
    ws: [],
    callService(domain, service, data) {
      this.calls.push([domain, service, data]);
    },
    ...overrides,
  };
  if (ws)
    hass.callWS = async (msg) => {
      hass.ws.push(msg);
      if (msg.type !== "recorder/statistics_during_period") return null;
      const out = {};
      for (const id of msg.statistic_ids) {
        if (msg.period === "day") {
          const series = id === "sensor.lavender_weight" ? (i) => 36 + i * 0.22 : (i) => 32 + i * 0.035;
          out[id] = Array.from({ length: 30 }, (_, i) => ({ start: midnight(now, i - 29), mean: Math.round(series(i) * 100) / 100 }));
        } else {
          const start = new Date(msg.start_time).getTime();
          const hours = Math.floor((now - start) / 3.6e6);
          out[id] = Array.from({ length: hours }, (_, k) => {
            const t = start + k * 3.6e6;
            const ago = (now - t) / 3.6e6;
            let mean;
            if (id === "sensor.lavender_weight") mean = w1 - 0.4 * (ago / 24);
            else if (id === "sensor.orchard_weight") mean = swarm && ago > 3 ? 33.0 : w2;
            else mean = Math.max(0, Math.round(1300 * Math.sin((Math.PI * (new Date(t).getHours() - 6)) / 14)));
            return { start: t, mean };
          });
        }
      }
      return out;
    };
  return hass;
};

export const HIVES = {
  hives: [
    { name: "Lavender", weight: "sensor.lavender_weight", temperature: "sensor.lavender_temperature", humidity: "sensor.lavender_humidity", activity: "sensor.lavender_bee_activity", supers: 2 },
    { name: "Orchard", weight: "sensor.orchard_weight", temperature: "sensor.orchard_temperature", humidity: "sensor.orchard_humidity", supers: 1 },
  ],
  outside: "sensor.outside_temperature",
};

// Renders the beehive cards with the mock apiary and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/beehive.mjs
// Captures: beehive-healthy, beehive-swarm, beehive-cold, beehive-one, beehive-three, beehive-offline, beehive-narrow,
// beehive-mini-healthy, beehive-mini-swarm, beehive-mini-zoom (each with its -dark twin).
import { pair, shoot } from "./harness.mjs";
import { pageScript, setup } from "./mock.mjs";

// Stills: animations: false keeps the bees in place, so a capture only changes when the card does.
const still = (file, s) => pair(file, { ...s, config: { animations: false, ...s.config } });
const scenes = ["healthy", "swarm", "cold", "one", "three", "offline"].flatMap((scene) => still(scene, { scene }));
await shoot({ prefix: "beehive", tag: "beehive-card", shots: [...scenes, ...still("narrow", { scene: "healthy", width: 300 })], setup, ws: pageScript() });
await shoot({
  prefix: "beehive-mini",
  tag: "beehive-mini-card",
  shots: [...still("healthy", { scene: "healthy" }), ...still("swarm", { scene: "swarm" }), ...still("zoom", { scene: "swarm", open: ".zoom" })],
  setup,
  ws: pageScript(),
});

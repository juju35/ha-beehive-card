# Changelog

## 1.0.4 - 2027-01-01

### Fixes
- **`animations: false`** stops everything that moves in the card: its transitions too, and what still moved outside the illustrated header. Its states and its buttons stay.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.0.3 - 2026-12-27

### Fixes
- When a value changes, the card is updated in place instead of being written again: hover, focus, scroll and animations are kept.

## 1.0.2 - 2026-12-27

### Performance
- The card is no longer written again when an update changes nothing it shows, such as a sensor's last decimals.

## 1.0.1 - 2026-12-26

### Fixes
- The dashboard no longer jumps back up when the card is drawn again.

## 1.0.0 - 2026-12-20

### Features
- First release: `beehive-card` and `beehive-mini-card`. Up to three hives, each with its scale, its brood temperature, its humidity and an optional entrance counter (`hives`, or the single-hive options, or found by `area`): the selected hive's weight over 30 days as a curve, its 24 h change, brood temperature and humidity, and the bees' activity of the day, with a pill per hive to switch between them.
- Alerts: a sudden weight loss (`swarm_drop`, 1.5 kg in 24 h by default: a possible swarm), a brood under `brood_min` (32 °C by default) and a hive whose sensors do not answer, each as a banner during the alert only; status healthy, nectar flow (the hive gains weight) or check a hive.
- An illustrated header with one to three Langstroth hives (`supers` per hive), their scales and lavender; the bees fly around the hives by day while they are active and are inside at night (the dark theme); a hive needing a look carries an amber mark.
- The mini card: the banner alone with the weight, the 24 h change and the alert as chips, and a zoom to the full card. Visual editor for both cards, light and dark themes, 22 languages.

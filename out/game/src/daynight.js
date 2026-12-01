// Day/night phase helpers.
import { DAY } from './config.js';

export function timeOfDay(world) { return world.state.time / DAY.length; }
export function phase(world) {
  const t = timeOfDay(world);
  if (t < DAY.dayEnd) return 'day';
  if (t < DAY.duskEnd) return 'dusk';
  if (t < DAY.nightEnd) return 'night';
  return 'dawn';
}
export function lightLevel(world) {
  const t = timeOfDay(world);
  if (t < DAY.dayEnd) return 1;
  if (t < DAY.duskEnd) return 1 - (t - DAY.dayEnd) / (DAY.duskEnd - DAY.dayEnd) * 0.7;
  if (t < DAY.nightEnd) return 0.45;
  return 0.45 + (t - DAY.nightEnd) / (1 - DAY.nightEnd) * 0.55;
}
export function isNight(world) { return phase(world) === 'night'; }
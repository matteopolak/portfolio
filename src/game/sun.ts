/*
 * Where the sun is for whoever is looking, from their clock alone. The time
 * zone gives a longitude and its daylight saving rules a rough latitude, so
 * sunrise and sunset land within an hour or so without asking for a location.
 */
import { Vector3 } from 'three';

const radians = Math.PI / 180;

/** Time zone offset in hours, east positive, on a given date. */
const offsetAt = (date: Date) => -date.getTimezoneOffset() / 60;

export function guessPlace(now: Date, zone = '') {
  const january = offsetAt(new Date(now.getFullYear(), 0, 1));
  const july = offsetAt(new Date(now.getFullYear(), 6, 1));
  const standard = Math.min(january, july);
  // Clocks go forward in summer, which tells the hemispheres apart.
  let latitude = january === july ? 22 : january > july ? -36 : 44;
  if (zone.startsWith('Europe/')) latitude = 50;
  else if (/^(Australia|Antarctica)\//.test(zone)) latitude = -32;
  else if (january === july && /^(Africa|Pacific)\//.test(zone)) latitude = -5;
  else if (/Sao_Paulo|Buenos_Aires|Montevideo/.test(zone)) latitude = -28;
  return { latitude, longitude: standard * 15 };
}

/** Elevation in degrees, and the direction in the game: -Z is north, +X east. */
export function sunAt(
  now: Date,
  place: { latitude: number; longitude: number }
) {
  const start = Date.UTC(now.getUTCFullYear(), 0, 0);
  const day = (now.getTime() - start) / 864e5;
  const declination = -23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365.25);
  const solarHours = ((day % 1) * 24 + place.longitude / 15 + 24) % 24;
  const hour = (solarHours - 12) * 15 * radians;
  const lat = place.latitude * radians;
  const dec = declination * radians;
  const up =
    Math.sin(lat) * Math.sin(dec) +
    Math.cos(lat) * Math.cos(dec) * Math.cos(hour);
  const east = -Math.cos(dec) * Math.sin(hour);
  const north =
    Math.cos(lat) * Math.sin(dec) -
    Math.sin(lat) * Math.cos(dec) * Math.cos(hour);
  return {
    elevation: Math.asin(up) / radians,
    direction: new Vector3(east, up, -north).normalize(),
  };
}

/** A fixed sun for the "always day" and "always night" settings. */
export const fixedSun = (night: boolean) => {
  const elevation = night ? -24 : 38;
  const around = 32 * radians;
  const e = elevation * radians;
  return {
    elevation,
    direction: new Vector3(
      Math.sin(around) * Math.cos(e),
      Math.sin(e),
      Math.cos(around) * Math.cos(e)
    ),
  };
};

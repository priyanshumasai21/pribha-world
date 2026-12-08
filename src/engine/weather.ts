import type { FilterId } from './filters';

export interface LiveWeather {
  tempC: number;
  code: number;
  isDay: boolean;
  label: string;
  rain: boolean;
}

const LABELS: [number[], string][] = [
  [[0], 'Clear'], [[1, 2], 'Partly cloudy'], [[3], 'Overcast'], [[45, 48], 'Fog'],
  [[51, 53, 55, 56, 57], 'Drizzle'], [[61, 63, 65, 66, 67], 'Rain'], [[71, 73, 75, 77], 'Snow'],
  [[80, 81, 82], 'Rain showers'], [[85, 86], 'Snow showers'], [[95, 96, 99], 'Thunderstorm'],
];

/** Current real weather from Open-Meteo (free, no key). */
export async function fetchWeather(lat: number, lon: number): Promise<LiveWeather> {
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&timezone=Asia%2FSeoul`);
  if (!res.ok) throw new Error('weather');
  const j = (await res.json()) as { current: { temperature_2m: number; weather_code: number; is_day: number } };
  const code = j.current.weather_code;
  return {
    tempC: Math.round(j.current.temperature_2m),
    code,
    isDay: j.current.is_day === 1,
    label: LABELS.find(([cs]) => cs.includes(code))?.[1] ?? 'Weather',
    rain: (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95,
  };
}

/** Korea Standard Time, right now. */
export function koreaTime(d = new Date()) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false });
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: 'numeric', hour12: false }).format(d));
  const month = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', month: 'numeric' }).format(d));
  const day = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', day: 'numeric' }).format(d));
  return { text: f.format(d), hour, month, day };
}

/** "Live" filter: pick the look that matches Korea's real time and weather right now. */
export function liveFilter(w: LiveWeather | null): Exclude<FilterId, 'live'> {
  const t = koreaTime();
  const night = w ? !w.isDay : t.hour < 6 || t.hour >= 19;
  if (w?.rain && night) return 'rain-night';
  if (night) return 'night';
  if ((t.month === 3 && t.day >= 25) || (t.month === 4 && t.day <= 15)) return 'blossom';
  if (t.hour >= 16) return 'golden';
  if (t.hour < 10) return 'morning';
  return 'off';
}

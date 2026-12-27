import { agree, getLanguage, localized, tr } from '@/i18n';

const pad = (n: number) => String(n).padStart(2, '0');

/** 75 -> « 1:15 », 3700 -> « 1:01:40 » */
export function clock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export function duration(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${pad(min % 60)}`;
}

/** Nombre dans la langue affichée, une ou deux décimales au plus : 1 250,5 ou 1,250.5 */
export function num(n: number): string {
  const [int, dec] = String(Math.round(n * 100) / 100).split('.');
  const [space, point] = getLanguage() === 'fr' ? ['\u202f', ','] : [',', '.'];
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, space);
  return dec ? `${grouped}${point}${dec}` : grouped;
}

/** « 45 % » en français, « 45% » en anglais. */
export const percent = (n: number): string => tr('{0} %', num(n));

export const kg = (n: number) => `${num(n)} kg`;

/** Charge totale : en tonnes à partir de 10 000 kg. */
export const volumeLabel = (n: number) =>
  n >= 10000 ? `${num(Math.round(n / 100) / 10)} t` : kg(Math.round(n));

/** Lit une saisie « 82,5 » ou « 82.5 ». */
export function parseNum(text: string): number | null {
  // En anglais, la virgule sépare les milliers : « 1,250 ». Une virgule seule reste acceptée comme décimale.
  const plain = getLanguage() !== 'fr' && /^\s*\d{1,3}(,\d{3})+(\.\d+)?\s*$/.test(text) ? text.replace(/,/g, '') : text;
  const n = Number(plain.replace(',', '.').replace(/\s/g, ''));
  return text.trim() === '' || !Number.isFinite(n) || n < 0 ? null : n;
}

export function dayKey(time: number | Date): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Midi du jour donné : à l'abri des changements d'heure. */
export function dayTime(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
}
/** Nombre de jours de `from` à `to`. */
export const daysBetween = (from: string, to: string) => Math.round((dayTime(to) - dayTime(from)) / 86400000);

const MONTHS = localized(['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']);
const DAYS = localized(['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']);

export function dateLabel(time: number | Date): string {
  const d = new Date(time);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** La même date sans le jour de la semaine : « 27 déc. » */
export function shortDate(time: number | Date): string {
  const d = new Date(time);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function dayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function ago(time: number, now: number): string {
  const min = Math.floor((now - time) / 60000);
  if (min < 1) return tr('à l’instant');
  if (min < 60) return tr('il y a {0} min', min);
  if (min < 1440) return tr('il y a {0} h', Math.floor(min / 60));
  if (min < 10080) return tr('il y a {0} j', Math.floor(min / 1440));
  return dateLabel(time);
}

/** Accepte JJ/MM/AAAA et renvoie AAAA-MM-JJ, ou null si la date n'existe pas. */
export function parseDate(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getMonth() === mo - 1 && date.getDate() === d ? dayKey(date) : null;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${agree(n, one, many)}`;

/** Minuit, heure du téléphone, au début du jour donné. */
export function dayStart(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export const CHILE_TZ = 'America/Santiago';

/** 'YYYY-MM-DD' en hora de Chile (misma lógica que el dashboard del backend). */
export function chileDayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CHILE_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Etiqueta corta del día: 'Lun', 'Mar', 'Mié'... */
export function chileDayLabel(date: Date): string {
  const raw = new Intl.DateTimeFormat('es-CL', {
    timeZone: CHILE_TZ,
    weekday: 'short',
  }).format(date);
  const clean = raw.replace('.', '');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function formatDateChile(date: Date): string {
  return new Intl.DateTimeFormat('es-CL', {
    timeZone: CHILE_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeChile(date: Date): string {
  return new Intl.DateTimeFormat('es-CL', {
    timeZone: CHILE_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const DAY_MS = 24 * 60 * 60 * 1000;

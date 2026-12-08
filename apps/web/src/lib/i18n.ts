import { useSyncExternalStore } from 'react';
import { hostMessages } from '../features/host/messages';
import { liveMessages } from '../features/host/live/messages';
import { sharedMessages } from '../features/landing/messages';
import { playerMessages } from '../features/player/messages';

export type Locale = 'en' | 'de';
const STORAGE_KEY = 'pq:language';
const CHANGE_EVENT = 'pq:language-change';

function browserLocale(): Locale {
  for (const language of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const base = language.toLowerCase().split('-')[0];
    if (base === 'de' || base === 'en') return base;
  }
  return 'en';
}

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'de') return saved;
  } catch {
    // Language selection still works when storage is unavailable.
  }
  return browserLocale();
}

let locale = initialLocale();
document.documentElement.lang = locale;

export function getLocale(): Locale {
  return locale;
}

export function setLocale(next: Locale): boolean {
  locale = next;
  document.documentElement.lang = next;
  window.dispatchEvent(new Event(CHANGE_EVENT));
  try {
    localStorage.setItem(STORAGE_KEY, next);
    return true;
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    locale = event.newValue === 'en' || event.newValue === 'de' ? event.newValue : browserLocale();
    document.documentElement.lang = locale;
    onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

const german: Record<string, string> = {
  ...hostMessages,
  ...liveMessages,
  ...sharedMessages,
  ...playerMessages,
  'Colour theme': 'Farbschema',
  System: 'System',
  Light: 'Hell',
  Dark: 'Dunkel',
  'Theme changed, but could not be saved in this browser.':
    'Das Farbschema wurde geändert, konnte aber in diesem Browser nicht gespeichert werden.',
  Language: 'Sprache',
  'Language changed, but could not be saved in this browser.':
    'Die Sprache wurde geändert, konnte aber in diesem Browser nicht gespeichert werden.',
};

export function translate(key: string, params: Record<string, string | number> = {}): string {
  const text = locale === 'de' ? (german[key] ?? key) : key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
}

export function useTranslation() {
  const current = useSyncExternalStore(subscribe, getLocale);
  return { t: translate, locale: current };
}

const errors: Record<string, string> = {
  INVALID: 'Die Eingabe ist ungültig.',
  UNAUTHORIZED: 'Bitte melde dich erneut an.',
  FORBIDDEN: 'Du hast keinen Zugriff auf diese Aktion.',
  NOT_FOUND: 'Das Gesuchte wurde nicht gefunden.',
  NOT_ATTACHED: 'Du bist nicht mit diesem Spiel verbunden.',
  RATE_LIMITED: 'Zu viele Anfragen. Bitte versuche es später erneut.',
  LOCKED: 'Der Beitritt zu diesem Spiel ist gesperrt.',
  FULL: 'Dieses Spiel ist voll.',
  NAME_TAKEN: 'Dieser Name ist bereits vergeben.',
  NAME_REJECTED: 'Dieser Name ist nicht erlaubt.',
  WRONG_PHASE: 'Diese Aktion ist jetzt nicht möglich.',
  ALREADY_ANSWERED: 'Du hast bereits geantwortet.',
  TOO_LATE: 'Die Zeit ist abgelaufen.',
  KICKED: 'Du wurdest aus dem Spiel entfernt.',
  ENDED: 'Dieses Spiel ist beendet.',
  INTERNAL: 'Ein Fehler ist aufgetreten. Bitte versuche es erneut.',
};

const uncodedErrors: Record<string, string> = {
  'Quiz not found.': 'Quiz nicht gefunden.',
  'Race results not found.': 'Rennergebnisse nicht gefunden.',
  'No race found with that PIN.': 'Zu dieser PIN wurde kein Rennen gefunden.',
  'Too many wrong PINs. Please wait a minute and try again.':
    'Zu viele falsche PINs. Bitte warte eine Minute und versuche es erneut.',
  'Not found.': 'Nicht gefunden.',
  'Please check your input.': 'Bitte überprüfe deine Eingaben.',
  'Invalid JSON body.': 'Ungültige JSON-Daten.',
  'Request body is too large.': 'Die Anfrage ist zu groß.',
  'Bad request.': 'Ungültige Anfrage.',
  'Something went wrong. Please try again.': 'Ein Fehler ist aufgetreten. Bitte versuche es erneut.',
};

export function translateError(code: string | undefined, fallback: string): string {
  return locale === 'de'
    ? (errors[code ?? ''] ?? uncodedErrors[fallback] ?? 'Ein Fehler ist aufgetreten. Bitte versuche es erneut.')
    : fallback;
}

import { TranslationData } from './types';

/**
 * Key segments that would read or write through an object's prototype.
 * Translation keys come from the API, so they must never reach
 * Object.prototype (prototype pollution).
 */
const FORBIDDEN_SEGMENTS = new Set(['__proto__', 'prototype', 'constructor']);

const hasOwn = (obj: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

/** True if no segment of a dot-notated key is `__proto__`, `prototype` or `constructor`. */
export function isSafeKeyPath(key: string): boolean {
  return key.split('.').every((segment) => !FORBIDDEN_SEGMENTS.has(segment));
}

/**
 * Get a translation by key. Tries the key as-is first (the API and
 * kotomot-node-sdk return a flat `{ keyPath: value }` map), then walks
 * nested objects using dot notation. Only own properties are read.
 * @param translations - The translations object (flat or nested)
 * @param key - The key (e.g., 'checkout.payment.title')
 * @returns The translation value or null if not found
 */
export function getNestedTranslation(
  translations: TranslationData,
  key: string
): string | null {
  if (!translations || typeof translations !== 'object') return null;
  if (hasOwn(translations, key) && typeof translations[key] === 'string') {
    return translations[key] as string;
  }

  let current: string | TranslationData = translations;
  for (const k of key.split('.')) {
    if (current && typeof current === 'object' && hasOwn(current, k)) {
      current = current[k];
    } else {
      return null;
    }
  }

  return typeof current === 'string' ? current : null;
}

/**
 * Flatten nested translation object
 * @param obj - The nested translation object
 * @param prefix - The prefix for keys
 * @returns Flattened object with dot-notated keys
 */
export function flattenTranslations(
  obj: TranslationData,
  prefix = ''
): Record<string, string> {
  const flattened: Record<string, string> = {};

  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key;

    if (typeof value === 'string') {
      flattened[newKey] = value;
    } else if (typeof value === 'object' && value !== null) {
      Object.assign(flattened, flattenTranslations(value, newKey));
    }
  }

  return flattened;
}

/**
 * Unflatten dot-notated keys to a nested object.
 * Keys with a `__proto__`, `prototype` or `constructor` segment are skipped,
 * and so is a key that would nest under an existing string value.
 * @param obj - The flattened object
 * @returns Nested translation object
 */
export function unflattenTranslations(obj: Record<string, string>): TranslationData {
  const result: TranslationData = {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value !== 'string' || !isSafeKeyPath(key)) continue;
    setPath(result, key.split('.'), value);
  }

  return result;
}

function setPath(target: TranslationData, keys: string[], value: string): void {
  let current = target;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (!hasOwn(current, k)) {
      current[k] = {};
    }
    const next = current[k];
    if (typeof next !== 'object' || next === null) return; // "a" is already a string
    current = next;
  }
  current[keys[keys.length - 1]] = value;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replace `{{name}}` placeholders (whitespace-tolerant), and `{name}` too when
 * `singleBraces` is set. Values are inserted literally: `$&` and similar
 * replacement patterns in a value are not expanded.
 */
export function interpolate(
  str: string,
  params: Record<string, string | number> | undefined,
  singleBraces = true
): string {
  let out = str;
  for (const [k, v] of Object.entries(params || {})) {
    const val = v === undefined || v === null ? '' : String(v);
    const name = escapeRegExp(k);
    out = out.replace(new RegExp(`{{\\s*${name}\\s*}}`, 'g'), () => val);
    if (singleBraces) {
      out = out.replace(new RegExp(`{\\s*${name}\\s*}`, 'g'), () => val);
    }
  }
  return out;
}

import { isLocale, type Locale } from './Locale';

export function detectLocale(): Locale {
  const candidates =
    // Stryker disable next-line ArrayDeclaration: a placeholder entry is not a locale tag, so detection falls through to the default
    typeof navigator !== 'undefined' ? [navigator.language, ...(navigator.languages ?? [])] : [];
  for (const raw of candidates) {
    const tag = raw?.toLowerCase().split('-')[0];
    if (isLocale(tag)) return tag;
  }
  return 'en';
}

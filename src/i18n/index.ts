// The app's language: English or Rioplatense Spanish, with the switch. Each device remembers its
// choice. A device that never chose starts in its browser's language (Ángela, 18/12, with the demo
// open to anyone); until then every new device started in English.
// Plain TypeScript (.ts imports, no JSX), so the store can use it under `npm test` in Node.
import { create } from 'zustand';
import { readLanguage, saveLanguage } from '../services/deviceStorage.ts';
import { en, type Dict } from './en.ts';
import { es } from './es.ts';

export type Lang = 'en' | 'es';
export type { Dict };

const DICTS: Record<Lang, Dict> = { en, es };
const HTML_LANG: Record<Lang, string> = { en: 'en', es: 'es-AR' };

function toLang(value: string): Lang {
    return value === 'es' ? 'es' : 'en';
}

/**
 * The language a browser asks for: its first preference that is Spanish or English, any variant
 * (es-AR, es-ES, en-US...). One that asks for neither, or nothing, gets English.
 */
export function browserLang(languages: readonly string[] | undefined): Lang {
    for (const tag of languages ?? []) {
        const base = tag.trim().toLowerCase().split('-')[0];
        if (base === 'es') return 'es';
        if (base === 'en') return 'en';
    }
    return 'en';
}

/** The device's own choice, or else its browser's language. */
function firstLang(): Lang {
    const saved = readLanguage();
    if (saved) return toLang(saved);
    if (typeof navigator === 'undefined') return 'en';
    return browserLang(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

function tellTheDocument(lang: Lang): void {
    if (typeof document !== 'undefined') document.documentElement.lang = HTML_LANG[lang];
}

interface LangState {
    lang: Lang;
    setLang: (lang: Lang) => void;
}

export const useLangStore = create<LangState>((set) => {
    const lang = firstLang();
    tellTheDocument(lang);

    return {
        lang,
        setLang: (next) => {
            saveLanguage(next);
            tellTheDocument(next);
            set({ lang: next });
        },
    };
});

/** The texts in the current language, for components. */
export function useT(): Dict {
    return DICTS[useLangStore((state) => state.lang)];
}

/** The texts in the current language, outside React (the store's messages). */
export function tr(): Dict {
    return DICTS[useLangStore.getState().lang];
}

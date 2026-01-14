import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

import fr from './locales/fr.json';
import en from './locales/en.json';
import de from './locales/de.json';
import es from './locales/es.json';

export type Language = 'fr' | 'en' | 'de' | 'es';

type TranslationKey = string;
type Translations = typeof fr;

const translations: Record<Language, Translations> = { fr, en, de, es };

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;
  tArray: (key: TranslationKey) => string[];
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'ia-partners-language';

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    // Try to get from localStorage
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && ['fr', 'en', 'de', 'es'].includes(stored)) {
      return stored as Language;
    }
    // Try to detect from browser
    const browserLang = navigator.language.split('-')[0];
    if (['fr', 'en', 'de', 'es'].includes(browserLang)) {
      return browserLang as Language;
    }
    return 'fr';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const getNestedValue = useCallback((obj: unknown, keys: string[]): unknown => {
    let value = obj;
    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = (value as Record<string, unknown>)[k];
      } else {
        return undefined;
      }
    }
    return value;
  }, []);

  const t = useCallback((key: TranslationKey): string => {
    const keys = key.split('.');
    let value = getNestedValue(translations[language], keys);
    
    // Fallback to French if not found
    if (value === undefined) {
      value = getNestedValue(translations.fr, keys);
    }
    
    return typeof value === 'string' ? value : key;
  }, [language, getNestedValue]);

  const tArray = useCallback((key: TranslationKey): string[] => {
    const keys = key.split('.');
    let value = getNestedValue(translations[language], keys);
    
    // Fallback to French if not found
    if (value === undefined) {
      value = getNestedValue(translations.fr, keys);
    }
    
    return Array.isArray(value) ? value : [];
  }, [language, getNestedValue]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, tArray }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

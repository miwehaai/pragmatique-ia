import { createContext } from 'react';

export type Language = 'fr' | 'en' | 'de' | 'es';

export interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  tArray: (key: string) => string[];
}

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

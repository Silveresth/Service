import { createContext, useContext, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const LanguageContext = createContext();

export const useLanguage = () => {
  return useContext(LanguageContext);
};

export const LanguageProvider = ({ children }) => {
  const { t, i18n } = useTranslation();
  const language = i18n.language || 'fr';

  const toggleLanguage = () => {
    const nextLang = language === 'fr' ? 'en' : 'fr';
    i18n.changeLanguage(nextLang);
    localStorage.setItem('language', nextLang);
  };

  useEffect(() => {
    localStorage.setItem('language', language);
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

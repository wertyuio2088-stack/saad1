import React, { createContext, useContext } from 'react';

export type AppLang = 'ar' | 'en';

export const UI_TRANSLATIONS = {
  ar: {
    brandShort: 'جنة الحارث',
    navCatalog: 'المنتجات',
    navIdea: 'فكرة ← كلشي',
    navStudio: 'خلفية بيضاء',
    navVideo: 'المونتاج',
    navQuotes: 'عروض الأسعار',
    navPublish: 'النشر التلقائي',
    navAssistant: 'الذكاء الهندسي',
    navAi: 'المزودون',
    navWindows: 'التنزيل والفحص',
    navVideoShort: 'الفيديو',
    navQuotesShort: 'الأسعار',
    navPublishShort: 'النشر',
    navAssistantShort: 'الذكاء',
    heroSubtitle: 'مضخات زراعية وضغط عالي ومنظومات حريق ومحركات',
    phoneLabel: 'هاتف:',
    activeProduct: 'المنتج النشط:',
    darkMode: 'الوضع الليلي',
    lightMode: 'الوضع النهاري',
    langSwitch: 'English',
    statProducts: 'المنتجات بالكتالوج',
    statProductsUnit: 'منتج',
    statQuotes: 'عروض الأسعار المحفوظة',
    statQuotesUnit: 'عرض',
    statPosts: 'المنشورات المجدولة',
    statPostsUnit: 'منشور',
    statEngines: 'محركات التوليد',
    statEnginesValue: '65 ذكاء · 100 Ollama · 51 صوت · 18 صور',
    loadingText: 'جاري تحميل الكتالوج ومنظومة النشر...',
  },
  en: {
    brandShort: 'Janat Al-Hareth',
    navCatalog: 'Catalog',
    navIdea: 'Idea Factory',
    navStudio: 'White Studio',
    navVideo: 'Video Studio',
    navQuotes: 'Quotes',
    navPublish: 'Auto Publish',
    navAssistant: 'Smart Engineer',
    navAi: 'AI & Voices',
    navWindows: 'Download & Audit',
    navVideoShort: 'Video',
    navQuotesShort: 'Quotes',
    navPublishShort: 'Publish',
    navAssistantShort: 'AI Chat',
    heroSubtitle: 'Agricultural, High-Pressure & Fire Pumps, Submersibles & Motors',
    phoneLabel: 'Phone:',
    activeProduct: 'Active Product:',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    langSwitch: 'العربية',
    statProducts: 'Catalog Products',
    statProductsUnit: 'items',
    statQuotes: 'Saved Quotations',
    statQuotesUnit: 'quotes',
    statPosts: 'Scheduled Posts',
    statPostsUnit: 'posts',
    statEngines: 'Generation Engines',
    statEnginesValue: '65 AI · 100 Ollama · 51 Voices · 18 Img',
    loadingText: 'Loading catalog and publishing suite...',
  },
} as const;

export interface LanguageContextValue {
  lang: AppLang;
  isEn: boolean;
  t: (typeof UI_TRANSLATIONS)[AppLang];
  toggleLang: () => void;
}

export const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  isEn: false,
  t: UI_TRANSLATIONS.ar,
  toggleLang: () => {},
});

export function useLang(): LanguageContextValue {
  return useContext(LanguageContext);
}

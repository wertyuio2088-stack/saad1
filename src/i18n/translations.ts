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
    statEnginesValue: '75+ ذكاء · 100 Ollama · 51 صوت · 18 صور',
    loadingText: 'جاري تشغيل استوديو الفيديو والإعلانات...',
  },
  en: {
    brandShort: 'Janat Al-Hareth',
    navCatalog: 'Catalog',
    navIdea: 'Ad Factory',
    navStudio: 'Image Studio',
    navVideo: 'Video Studio',
    navQuotes: 'Quotes',
    navPublish: 'Auto Publish',
    navAssistant: 'AI Chat Studio',
    navAi: 'Keyless AI',
    navWindows: 'Run & Guide',
    navVideoShort: 'Video',
    navQuotesShort: 'Quotes',
    navPublishShort: 'Publish',
    navAssistantShort: 'Chat',
    heroSubtitle: 'Video Production, Ads, Quotes & Industrial Pump Catalog',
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
    statEnginesValue: '75+ AI · 100 Ollama · 51 Voices · 18 Img',
    loadingText: 'Loading Janat Al-Hareth Studio...',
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

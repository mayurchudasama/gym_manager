import i18n from 'i18next';
import {initReactI18next} from 'react-i18next';
import {getLocales} from 'react-native-localize';
import en from './locales/en/common.json';
import gu from './locales/gu/common.json';

const supportedLanguages = ["en","gu"] as const;
const deviceLanguage = getLocales()[0]?.languageCode;
const initialLanguage = supportedLanguages.find(language => language === deviceLanguage) ?? 'en';

void i18n.use(initReactI18next).init({
  compatibilityJSON: 'v4',
  resources: {
  'en': {translation: en},
  'gu': {translation: gu},
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: {escapeValue: false},
});

export {i18n};

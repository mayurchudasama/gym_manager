import {I18nManager} from 'react-native';
import {i18n} from './i18n';

const RTL_LANGUAGES = new Set<string>([]);

export async function changeLanguage(language: string): Promise<{reloadRequired: boolean}> {
  await i18n.changeLanguage(language);
  const shouldUseRtl = RTL_LANGUAGES.has(language.split('-')[0] ?? language);
  const reloadRequired = I18nManager.isRTL !== shouldUseRtl;
  if (reloadRequired) I18nManager.forceRTL(shouldUseRtl);
  return {reloadRequired};
}

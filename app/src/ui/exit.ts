import { BackHandler } from 'react-native';
import { translateText } from '@kotoventure/shared';
import { ask } from './confirm';

/** Ask before leaving the app (Android back button on the first screen, or "Exit app" in the Me tab). */
export async function confirmExit(lang?: string) {
  const t = (en: string, ko: string) => (lang === 'ko' ? ko : lang && lang !== 'en' ? translateText(en, lang) : en);
  if (await ask({ title: t('Exit app', '앱 종료'), message: t('Do you want to close the app?', '앱을 종료할까요?'), no: t('No', '아니오'), yes: t('Yes', '예') })) BackHandler.exitApp();
}

import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { api } from '../services/api';

/** The API serves the privacy policy, terms and account-deletion pages at its root (no /api/v1) */
export const webBase = () => String(api.defaults.baseURL ?? '').replace(/\/api\/v\d+\/?$/, '');

export const LEGAL = {
  privacy: '/legal/privacy',
  terms: '/legal/terms',
} as const;

export async function openWebPage(path: string) {
  const url = `${webBase()}${path}`;
  if (Platform.OS === 'web') {
    window.open(url, '_blank', 'noopener');
    return;
  }
  await WebBrowser.openBrowserAsync(url);
}

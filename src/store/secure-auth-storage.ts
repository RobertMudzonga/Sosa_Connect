import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { StateStorage } from 'zustand/middleware';

/**
 * Persisted auth state, split in two:
 *   - the access and refresh tokens go to the phone's secure storage (Keychain / Android Keystore);
 *   - the rest (the signed-in user's profile) stays in AsyncStorage.
 * Web has no secure storage, so everything stays in localStorage there.
 * Tokens saved in AsyncStorage by older app versions are moved across on first read.
 */
const TOKENS_KEY = 'kuwana.auth.tokens';
const secure = Platform.OS !== 'web';

type Persisted = { state?: Record<string, unknown>; version?: number };

export const secureAuthStorage: StateStorage = {
  async getItem(name) {
    const raw = await AsyncStorage.getItem(name);
    if (!secure) return raw;
    const parsed: Persisted | null = raw ? JSON.parse(raw) : null;
    const savedTokens = await SecureStore.getItemAsync(TOKENS_KEY);

    if (parsed?.state && (parsed.state.token || parsed.state.refreshToken)) {
      // Upgrade from an older version that kept tokens in plain storage
      if (!savedTokens) {
        await SecureStore.setItemAsync(TOKENS_KEY, JSON.stringify({ token: parsed.state.token ?? null, refreshToken: parsed.state.refreshToken ?? null }));
      }
      const { token: _t, refreshToken: _r, ...rest } = parsed.state;
      await AsyncStorage.setItem(name, JSON.stringify({ ...parsed, state: rest }));
      return JSON.stringify(parsed);
    }
    if (!parsed) return null;
    const tokens = savedTokens ? JSON.parse(savedTokens) : {};
    return JSON.stringify({ ...parsed, state: { ...parsed.state, ...tokens } });
  },

  async setItem(name, value) {
    if (!secure) return AsyncStorage.setItem(name, value);
    const parsed: Persisted = JSON.parse(value);
    const { token = null, refreshToken = null, ...rest } = parsed.state ?? {};
    if (token || refreshToken) await SecureStore.setItemAsync(TOKENS_KEY, JSON.stringify({ token, refreshToken }));
    else await SecureStore.deleteItemAsync(TOKENS_KEY);
    await AsyncStorage.setItem(name, JSON.stringify({ ...parsed, state: rest }));
  },

  async removeItem(name) {
    if (secure) await SecureStore.deleteItemAsync(TOKENS_KEY);
    await AsyncStorage.removeItem(name);
  },
};

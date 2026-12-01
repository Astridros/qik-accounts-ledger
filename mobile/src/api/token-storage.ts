import * as SecureStore from 'expo-secure-store';

export const TOKEN_KEY = 'qik.accessToken';

export const tokenStorage = {
  read: (): Promise<string | null> => SecureStore.getItemAsync(TOKEN_KEY),
  save: (token: string): Promise<void> =>
    SecureStore.setItemAsync(TOKEN_KEY, token),
  clear: (): Promise<void> => SecureStore.deleteItemAsync(TOKEN_KEY),
};

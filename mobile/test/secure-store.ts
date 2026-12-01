/** In-memory stand-in for expo-secure-store; tests inspect `secureStore` directly. */
export const secureStore = new Map<string, string>();

export const secureStoreMock = {
  getItemAsync: jest.fn((key: string) =>
    Promise.resolve(secureStore.get(key) ?? null),
  ),
  setItemAsync: jest.fn((key: string, value: string) => {
    secureStore.set(key, value);
    return Promise.resolve();
  }),
  deleteItemAsync: jest.fn((key: string) => {
    secureStore.delete(key);
    return Promise.resolve();
  }),
};

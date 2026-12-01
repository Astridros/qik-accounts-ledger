import AsyncStorage from '@react-native-async-storage/async-storage';
import { takeUnexpectedRequests } from './test/fetch';
import { resetConnection } from './test/netinfo';
import { secureStore } from './test/secure-store';

process.env.EXPO_PUBLIC_API_URL = 'http://api.test';

jest.mock(
  'expo-secure-store',
  () =>
    jest.requireActual<typeof import('./test/secure-store')>(
      './test/secure-store',
    ).secureStoreMock,
);

// Official mock: without it SafeAreaProvider waits for a native layout that never comes.
jest.mock(
  'react-native-safe-area-context',
  () =>
    jest.requireActual<{ default: unknown }>(
      'react-native-safe-area-context/jest/mock',
    ).default,
);

// Official in-memory mock; tests read and seed it through AsyncStorage itself.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock',
  ),
);

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default:
    jest.requireActual<typeof import('./test/netinfo')>('./test/netinfo')
      .netInfoMock,
}));

// The native module is absent under Jest; Node's Web Crypto gives real UUIDs.
jest.mock('expo-crypto', () => ({
  randomUUID: () => globalThis.crypto.randomUUID(),
}));

jest.mock('@react-native-community/datetimepicker', () =>
  jest.requireActual<typeof import('./test/date-picker')>('./test/date-picker'),
);

afterEach(async () => {
  secureStore.clear();
  resetConnection();
  await AsyncStorage.clear();
  // A request without a mocked reply would only show up as a vague network
  // error on screen; this names it.
  expect(takeUnexpectedRequests()).toEqual([]);
});

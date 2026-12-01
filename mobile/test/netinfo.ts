import { act } from '@testing-library/react-native';

type Listener = (state: { isConnected: boolean | null }) => void;

const listeners = new Set<Listener>();
let isConnected: boolean | null = true;

/**
 * Stand-in for @react-native-community/netinfo: tests change the connection
 * with setConnection() and every subscriber is notified, as on a device.
 */
export const netInfoMock = {
  addEventListener: (listener: Listener) => {
    listeners.add(listener);
    listener({ isConnected });
    return () => {
      listeners.delete(listener);
    };
  },
};

export async function setConnection(connected: boolean | null): Promise<void> {
  isConnected = connected;
  await act(async () => {
    listeners.forEach((listener) => listener({ isConnected }));
  });
}

export function resetConnection(): void {
  isConnected = true;
  listeners.clear();
}

import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { Button, Text } from 'react-native';
import { secureStore, secureStoreMock } from '../../test/secure-store';
import { TOKEN_KEY } from '../api/token-storage';
import { useSession } from '../hooks/useSession';
import { SessionProvider } from './SessionProvider';

function SessionProbe() {
  const { status, getToken, signIn, signOut } = useSession();
  return (
    <>
      <Text>{`status:${status}`}</Text>
      <Text>{`token:${getToken() ?? 'none'}`}</Text>
      <Button title="sign in" onPress={() => void signIn('new-token')} />
      <Button title="sign out" onPress={() => void signOut()} />
    </>
  );
}

const renderSession = () =>
  render(
    <SessionProvider>
      <SessionProbe />
    </SessionProvider>,
  );

describe('SessionProvider', () => {
  it('restores the session from a stored token', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');

    await renderSession();

    expect(await screen.findByText('status:signedIn')).toBeOnTheScreen();
    expect(screen.getByText('token:stored-token')).toBeOnTheScreen();
  });

  it('starts signed out without a stored token', async () => {
    await renderSession();

    expect(await screen.findByText('status:signedOut')).toBeOnTheScreen();
    expect(screen.getByText('token:none')).toBeOnTheScreen();
  });

  it('starts signed out when the secure storage cannot be read', async () => {
    secureStoreMock.getItemAsync.mockRejectedValueOnce(new Error('locked'));

    await renderSession();

    expect(await screen.findByText('status:signedOut')).toBeOnTheScreen();
  });

  it('stores the token on sign in', async () => {
    await renderSession();
    await screen.findByText('status:signedOut');

    await fireEvent.press(screen.getByText('sign in'));

    expect(await screen.findByText('status:signedIn')).toBeOnTheScreen();
    expect(secureStore.get(TOKEN_KEY)).toBe('new-token');
  });

  it('deletes the token on sign out', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    await renderSession();
    await screen.findByText('status:signedIn');

    await fireEvent.press(screen.getByText('sign out'));

    expect(await screen.findByText('status:signedOut')).toBeOnTheScreen();
    await waitFor(() => expect(secureStore.has(TOKEN_KEY)).toBe(false));
  });

  it('signs out in memory even if the storage fails to delete', async () => {
    secureStore.set(TOKEN_KEY, 'stored-token');
    secureStoreMock.deleteItemAsync.mockRejectedValueOnce(new Error('locked'));
    await renderSession();
    await screen.findByText('status:signedIn');

    await fireEvent.press(screen.getByText('sign out'));

    expect(await screen.findByText('status:signedOut')).toBeOnTheScreen();
    expect(screen.getByText('token:none')).toBeOnTheScreen();
  });
});

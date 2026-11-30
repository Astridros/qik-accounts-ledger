import { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { secureStore } from '../../test/secure-store';
import { ApiError } from '../api/errors';
import { ME_QUERY } from '../api/operations/me';
import { TOKEN_KEY } from '../api/token-storage';
import { SessionProvider } from '../providers/SessionProvider';
import { HomeScreen } from './HomeScreen';

const ME = {
  __typename: 'User',
  id: '3f1c9a52-8a4e-4f7a-9b8e-2d6f0c1b7e44',
  email: 'ana@example.com',
  fullName: 'Ana Pérez',
};

const meSuccess: MockLink.MockedResponse = {
  request: { query: ME_QUERY },
  result: { data: { me: ME } },
};

const meNetworkFailure: MockLink.MockedResponse = {
  request: { query: ME_QUERY },
  // MockedProvider skips the HTTP transport, so it delivers what the transport would.
  error: new ApiError('NETWORK_ERROR'),
};

function renderHome(mocks: MockLink.MockedResponse[]) {
  return render(
    <SessionProvider>
      <MockedProvider mocks={mocks}>
        <HomeScreen />
      </MockedProvider>
    </SessionProvider>,
  );
}

describe('HomeScreen', () => {
  it('shows a loading state, then greets the user of the me query', async () => {
    await renderHome([meSuccess]);

    expect(screen.getByLabelText('Cargando')).toBeOnTheScreen();
    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
    expect(screen.getByText('ana@example.com')).toBeOnTheScreen();
  });

  it('explains a connection failure and retries on demand', async () => {
    await renderHome([meNetworkFailure, meSuccess]);

    expect(
      await screen.findByText(
        'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.',
      ),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Hola, Ana Pérez')).toBeOnTheScreen();
  });

  it('signs out and deletes the stored token', async () => {
    secureStore.set(TOKEN_KEY, 'token-123');
    await renderHome([meSuccess]);

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Cerrar sesión' }),
    );

    await waitFor(() => expect(secureStore.has(TOKEN_KEY)).toBe(false));
  });
});

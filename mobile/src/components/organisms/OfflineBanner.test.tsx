import { render, screen } from '@testing-library/react-native';
import { setConnection } from '../../../test/netinfo';
import { ConnectivityProvider } from '../../providers/ConnectivityProvider';
import { OfflineBanner } from './OfflineBanner';

const NOTICE = 'Sin conexión. Estás viendo los últimos datos guardados.';

const renderBanner = () =>
  render(
    <ConnectivityProvider>
      <OfflineBanner />
    </ConnectivityProvider>,
  );

describe('OfflineBanner', () => {
  it('stays hidden while there is a network', async () => {
    await renderBanner();

    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('treats an unknown network state as online', async () => {
    await renderBanner();

    await setConnection(null);

    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it('announces the lost connection and hides again when it returns', async () => {
    await renderBanner();

    await setConnection(false);
    expect(screen.getByRole('alert')).toHaveTextContent(NOTICE);

    await setConnection(true);
    expect(screen.queryByText(NOTICE)).toBeNull();
  });
});

import { LoadingView } from '../components/molecules/LoadingView';
import { useSession } from '../hooks/useSession';
import { AuthStack } from './AuthStack';
import { MainStack } from './MainStack';

/** Switches stacks on its own when the session starts or ends. */
export function RootNavigator() {
  const { status } = useSession();

  if (status === 'restoring') {
    return <LoadingView />;
  }
  return status === 'signedIn' ? <MainStack /> : <AuthStack />;
}

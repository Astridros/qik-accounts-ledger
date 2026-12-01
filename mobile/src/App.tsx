import { NavigationContainer } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './navigation/RootNavigator';
import { AppApolloProvider } from './providers/AppApolloProvider';
import { ConnectivityProvider } from './providers/ConnectivityProvider';
import { SessionProvider } from './providers/SessionProvider';

export function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <ConnectivityProvider>
          <AppApolloProvider>
            <NavigationContainer>
              <RootNavigator />
            </NavigationContainer>
          </AppApolloProvider>
        </ConnectivityProvider>
      </SessionProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

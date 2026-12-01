import { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { NavigationContainer } from '@react-navigation/native';
import { render } from '@testing-library/react-native';
import { ReactNode } from 'react';
import { createAppCache } from '../src/api/apollo-cache';
import { MainStack } from '../src/navigation/MainStack';
import { MainStackParamList } from '../src/navigation/types';
import { SessionProvider } from '../src/providers/SessionProvider';

export type Mocks = MockLink.MockedResponse[];

// Like the app's client: a refetch never joins a read still in flight.
const NO_DEDUPLICATION = {
  watchQuery: { context: { queryDeduplication: false } },
  query: { context: { queryDeduplication: false } },
};

/**
 * MockedProvider over the app's real cache and request behavior, so type
 * policies and refetches work in unit tests as they do in the app.
 */
export function apolloWrapper(mocks: Mocks) {
  const cache = createAppCache();
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MockedProvider
        mocks={mocks}
        cache={cache}
        defaultOptions={NO_DEDUPLICATION}
      >
        {children}
      </MockedProvider>
    );
  };
}

type MainRoute = {
  [Name in keyof MainStackParamList]: {
    name: Name;
    params?: MainStackParamList[Name];
  };
}[keyof MainStackParamList];

/**
 * The signed-in navigation with its screens, answering GraphQL from mocks.
 * `openAt` starts directly on a screen, as a deep link would; a list of
 * routes also builds the screens underneath, the last one on top.
 */
export function renderMainStack(
  mocks: Mocks,
  openAt?: MainRoute | MainRoute[],
) {
  const routes = openAt && (Array.isArray(openAt) ? openAt : [openAt]);
  const Apollo = apolloWrapper(mocks);
  return render(
    <SessionProvider>
      <Apollo>
        <NavigationContainer initialState={routes ? { routes } : undefined}>
          <MainStack />
        </NavigationContainer>
      </Apollo>
    </SessionProvider>,
  );
}

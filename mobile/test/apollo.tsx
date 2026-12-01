import { ApolloLink } from '@apollo/client';
import { MockLink } from '@apollo/client/testing';
import { MockedProvider } from '@apollo/client/testing/react';
import { NavigationContainer } from '@react-navigation/native';
import { render } from '@testing-library/react-native';
import { getOperationAST } from 'graphql';
import { ReactNode, useState } from 'react';
import { Observable, Subscription } from 'rxjs';
import { createAppCache } from '../src/api/apollo-cache';
import { MainStack } from '../src/navigation/MainStack';
import { MainStackParamList } from '../src/navigation/types';
import { SessionProvider } from '../src/providers/SessionProvider';

/** A mocked answer that arrives only when the test releases it. */
export interface HeldResponse {
  response: MockLink.MockedResponse;
  /** Lets the answer through, once the test has checked the state before it. */
  release: () => void;
  released: Promise<void>;
}

export type Mocks = (MockLink.MockedResponse | HeldResponse)[];

/**
 * Holds an answer until the test calls release(), so a loading or in-flight
 * state is observable however fast or slow the run, without timers.
 */
export function held(response: MockLink.MockedResponse): HeldResponse {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { response, release, released };
}

function isHeld(
  mock: MockLink.MockedResponse | HeldResponse,
): mock is HeldResponse {
  return 'released' in mock;
}

function operationNameOf(response: MockLink.MockedResponse): string {
  return getOperationAST(response.request.query)?.name?.value ?? '';
}

/**
 * Lets each held answer through only after its release. A held answer is
 * found by operation name and position among the mocks of that operation,
 * which is the order MockLink answers the requests in.
 */
function holdingLink(mocks: Mocks): ApolloLink {
  const gates = new Map<string, Promise<void>>();
  const mocked = new Map<string, number>();
  for (const mock of mocks) {
    const name = operationNameOf(isHeld(mock) ? mock.response : mock);
    const position = (mocked.get(name) ?? 0) + 1;
    mocked.set(name, position);
    if (isHeld(mock)) {
      gates.set(`${name}#${position}`, mock.released);
    }
  }

  const requested = new Map<string, number>();
  return new ApolloLink((operation, forward) => {
    const name = operation.operationName ?? '';
    const position = (requested.get(name) ?? 0) + 1;
    requested.set(name, position);
    const gate = gates.get(`${name}#${position}`);
    if (!gate) {
      return forward(operation);
    }
    return new Observable((observer) => {
      let subscription: Subscription | undefined;
      let active = true;
      void gate.then(() => {
        if (active) {
          subscription = forward(operation).subscribe(observer);
        }
      });
      return () => {
        active = false;
        subscription?.unsubscribe();
      };
    });
  });
}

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
    // One link per mount, as MockedProvider builds its MockLink per mount.
    const [link] = useState(() =>
      ApolloLink.from([
        holdingLink(mocks),
        new MockLink(
          mocks.map((mock) => (isHeld(mock) ? mock.response : mock)),
        ),
      ]),
    );
    return (
      <MockedProvider
        link={link}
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

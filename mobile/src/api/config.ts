// Inlined by Metro at build time from mobile/.env.
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

if (!apiUrl) {
  throw new Error(
    'EXPO_PUBLIC_API_URL is not set. Copy mobile/.env.example to mobile/.env and restart Metro.',
  );
}

export const API_URL = apiUrl.replace(/\/+$/, '');
export const GRAPHQL_URL = `${API_URL}/graphql`;

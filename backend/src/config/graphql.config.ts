import { ApolloServerPluginLandingPageLocalDefault } from '@apollo/server/plugin/landingPage/default';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Request } from 'express';
import { join } from 'node:path';
import { GraphqlContext } from '../common/context/request-from-context';
import { formatGraphqlError } from '../common/graphql/format-graphql-error';
import { operationLimitsRule } from '../common/graphql/operation-limits.rule';
import { NodeEnvironment } from './env.validation';

type ApolloPlugin = NonNullable<ApolloDriverConfig['plugins']>[number];

// Resolves to backend/schema.gql from both src/config and dist/config.
const SCHEMA_FILE = join(__dirname, '..', '..', 'schema.gql');

/**
 * Apollo Sandbox outside production. @apollo/server ships separate CJS and ESM
 * typings and @nestjs/apollo (ESM) types its options with the ESM ones, so the
 * plugin built from this CommonJS project needs a structural cast.
 */
function sandboxLandingPage(): ApolloPlugin {
  return ApolloServerPluginLandingPageLocalDefault({
    footer: false,
  }) as unknown as ApolloPlugin;
}

export function buildGraphqlOptions(
  nodeEnv: NodeEnvironment,
): ApolloDriverConfig {
  const isProduction = nodeEnv === 'production';

  return {
    driver: ApolloDriver,
    // Outside production the schema is written to disk and versioned; production keeps it in memory.
    autoSchemaFile: isProduction ? true : SCHEMA_FILE,
    sortSchema: true,
    // Disables the driver's GraphiQL; the driver then also disables Apollo's landing page
    // unless another plugin (Sandbox below) renders one.
    graphiql: false,
    plugins: isProduction ? [] : [sandboxLandingPage()],
    introspection: !isProduction,
    validationRules: [operationLimitsRule],
    hideSchemaDetailsFromClientErrors: isProduction,
    includeStacktraceInErrorResponses: false,
    autoTransformHttpErrors: false,
    formatError: formatGraphqlError,
    context: ({ req }: { req: Request }): GraphqlContext => ({ req }),
  };
}

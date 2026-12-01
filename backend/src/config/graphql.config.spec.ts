import { operationLimitsRule } from '../common/graphql/operation-limits.rule';
import { buildGraphqlOptions } from './graphql.config';

describe('buildGraphqlOptions', () => {
  it.each(['production', 'development'] as const)(
    'limits the size of every operation in %s',
    (nodeEnv) => {
      expect(buildGraphqlOptions(nodeEnv).validationRules).toEqual([
        operationLimitsRule,
      ]);
    },
  );

  it('turns off introspection, the landing page and the schema file in production', () => {
    const options = buildGraphqlOptions('production');

    expect(options.introspection).toBe(false);
    expect(options.plugins).toEqual([]);
    expect(options.graphiql).toBe(false);
    expect(options.autoSchemaFile).toBe(true);
    expect(options.hideSchemaDetailsFromClientErrors).toBe(true);
    expect(options.includeStacktraceInErrorResponses).toBe(false);
  });

  it('serves Apollo Sandbox with introspection and writes schema.gql outside production', () => {
    const options = buildGraphqlOptions('development');

    expect(options.introspection).toBe(true);
    expect(options.plugins).toHaveLength(1);
    expect(options.autoSchemaFile).toEqual(
      expect.stringMatching(/backend[\\/]schema\.gql$/),
    );
    expect(options.includeStacktraceInErrorResponses).toBe(false);
  });
});

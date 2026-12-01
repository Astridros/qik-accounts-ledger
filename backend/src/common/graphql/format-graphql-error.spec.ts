import { formatGraphqlError } from './format-graphql-error';

describe('formatGraphqlError', () => {
  it('keeps the public shape of domain errors and drops everything else', () => {
    const result = formatGraphqlError({
      message: 'Validation failed',
      locations: [{ line: 1, column: 3 }],
      path: ['register'],
      extensions: {
        code: 'BAD_USER_INPUT',
        details: [{ field: 'email', messages: ['email must be an email'] }],
        stacktrace: ['Error: Validation failed', '    at Object.<anonymous>'],
      },
    });

    expect(result).toEqual({
      message: 'Validation failed',
      locations: [{ line: 1, column: 3 }],
      path: ['register'],
      extensions: {
        code: 'BAD_USER_INPUT',
        details: [{ field: 'email', messages: ['email must be an email'] }],
      },
    });
  });

  it.each([
    'GRAPHQL_PARSE_FAILED',
    'GRAPHQL_VALIDATION_FAILED',
    'BAD_REQUEST',
    'INTROSPECTION_DISABLED',
  ])('maps the Apollo request error %s to BAD_USER_INPUT', (code) => {
    const result = formatGraphqlError({
      message: 'Cannot query field "foo" on type "Query".',
      extensions: { code },
    });

    expect(result).toEqual({
      message: 'Cannot query field "foo" on type "Query".',
      extensions: { code: 'BAD_USER_INPUT' },
    });
  });

  it('replaces unknown errors with a generic internal error', () => {
    const result = formatGraphqlError({
      message: 'relation "users" does not exist',
      path: ['me'],
      extensions: { code: 'SOMETHING_ELSE', details: [{ sql: 'SELECT' }] },
    });

    expect(result).toEqual({
      message: 'Internal server error',
      path: ['me'],
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
  });

  it('treats errors without a code as internal', () => {
    expect(formatGraphqlError({ message: 'boom' })).toEqual({
      message: 'Internal server error',
      extensions: { code: 'INTERNAL_SERVER_ERROR' },
    });
  });
});

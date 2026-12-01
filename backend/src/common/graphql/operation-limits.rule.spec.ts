import { buildSchema, parse, validate } from 'graphql';
import { operationLimitsRule } from './operation-limits.rule';

// Unlike the API schema, Node is recursive, so any depth can be expressed.
const schema = buildSchema(`
  type Query { node: Node, a: Int, b: Int, c: Int, d: Int, e: Int, f: Int }
  type Node { child: Node, value: Int }
`);

const TOO_MANY = 'Operation has 6 root fields; at most 5 are allowed';
const TOO_DEEP = 'Operation is nested deeper than 6 levels';

function errorsOf(query: string): string[] {
  return validate(schema, parse(query), [operationLimitsRule]).map(
    (error) => error.message,
  );
}

/** { node { child { ... { value } } } } with the given number of levels. */
function nested(levels: number): string {
  return `{ node {${' child {'.repeat(levels - 2)} value${' }'.repeat(levels - 1)} }`;
}

describe('operationLimitsRule', () => {
  describe('root fields', () => {
    it('accepts up to 5', () => {
      expect(errorsOf('{ a b c d e }')).toEqual([]);
    });

    it('rejects 6', () => {
      expect(errorsOf('{ a b c d e f }')).toEqual([TOO_MANY]);
    });

    it('counts every alias of the same field', () => {
      expect(errorsOf('{ x1: a x2: a x3: a x4: a x5: a x6: a }')).toEqual([
        TOO_MANY,
      ]);
    });

    it('counts a repeated field once, as GraphQL executes it once', () => {
      expect(errorsOf('{ a a a a a a }')).toEqual([]);
    });

    it('counts the fields of fragments and inline fragments', () => {
      expect(
        errorsOf(`
          query { a ...More }
          fragment More on Query { b c ... on Query { d e f } }
        `),
      ).toEqual([TOO_MANY]);
    });

    it('expands a repeated fragment once', () => {
      expect(
        errorsOf('{ ...F ...F ...F } fragment F on Query { a b }'),
      ).toEqual([]);
    });

    it('ignores __typename', () => {
      expect(errorsOf('{ __typename a b c d e }')).toEqual([]);
    });
  });

  describe('depth', () => {
    it('accepts 6 levels', () => {
      expect(errorsOf(nested(6))).toEqual([]);
    });

    it('rejects 7 levels', () => {
      expect(errorsOf(nested(7))).toEqual([TOO_DEEP]);
    });

    it('measures the levels added through fragments', () => {
      expect(
        errorsOf(`
          { node { ... on Node { ...Deep } } }
          fragment Deep on Node {
            child { child { child { child { child { value } } } } }
          }
        `),
      ).toEqual([TOO_DEEP]);
    });

    it('ignores introspection, which production disables', () => {
      expect(
        errorsOf(
          '{ __schema { types { fields { type { ofType { ofType { ofType { name } } } } } } } }',
        ),
      ).toEqual([]);
    });
  });

  it('terminates on a fragment cycle, which NoFragmentCycles reports', () => {
    expect(
      errorsOf(`
        { node { ...A } }
        fragment A on Node { child { ...B } }
        fragment B on Node { child { ...A } }
      `),
    ).toEqual([]);
  });

  it('measures a fragment spread many times only once', () => {
    const fragments = Array.from(
      { length: 40 },
      (_, level) =>
        `fragment F${level} on Query { a ...F${level + 1} ...F${level + 1} }`,
    ).join('\n');

    expect(
      errorsOf(`{ ...F0 }\n${fragments}\nfragment F40 on Query { b }`),
    ).toEqual([]);
  });
});

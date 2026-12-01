import {
  FragmentDefinitionNode,
  GraphQLError,
  Kind,
  SelectionNode,
  SelectionSetNode,
  ValidationRule,
} from 'graphql';

/**
 * The app asks for one root field per operation. Five leave room to combine
 * screens and cap a request at 5 × 50 transactions instead of one page per alias.
 */
export const MAX_ROOT_FIELDS = 5;

/** The app goes 3 levels deep (transactions → items → field), the deepest the schema allows today. */
export const MAX_DEPTH = 6;

type FragmentLookup = (
  name: string,
) => FragmentDefinitionNode | null | undefined;

// Introspection (__schema, __type) is disabled in production and __typename costs nothing.
function isMetaField(name: string): boolean {
  return name.startsWith('__');
}

/**
 * Response keys (alias or name) of the root selection, with fragments expanded.
 * Each fragment is expanded once: repeating it adds no new keys.
 */
function collectRootKeys(
  selectionSet: SelectionSetNode,
  getFragment: FragmentLookup,
  keys: Set<string>,
  expanded: Set<string>,
): Set<string> {
  for (const selection of selectionSet.selections) {
    if (selection.kind === Kind.FIELD) {
      if (!isMetaField(selection.name.value)) {
        keys.add((selection.alias ?? selection.name).value);
      }
    } else if (selection.kind === Kind.INLINE_FRAGMENT) {
      collectRootKeys(selection.selectionSet, getFragment, keys, expanded);
    } else if (!expanded.has(selection.name.value)) {
      expanded.add(selection.name.value);
      const fragment = getFragment(selection.name.value);
      if (fragment) {
        collectRootKeys(fragment.selectionSet, getFragment, keys, expanded);
      }
    }
  }
  return keys;
}

// Depths are measured only up to one level past the maximum, so a hostile
// document never makes the walk go deeper than that.
const DEPTH_LIMIT = MAX_DEPTH + 1;

/** Depth of the selection set, capped at limit. */
function depthOf(
  selectionSet: SelectionSetNode,
  fragmentDepth: (name: string) => number,
  limit: number,
): number {
  let deepest = 0;
  for (const selection of selectionSet.selections) {
    deepest = Math.max(
      deepest,
      selectionDepth(selection, fragmentDepth, limit),
    );
    if (deepest >= limit) {
      break;
    }
  }
  return deepest;
}

function selectionDepth(
  selection: SelectionNode,
  fragmentDepth: (name: string) => number,
  limit: number,
): number {
  if (selection.kind === Kind.FIELD) {
    if (isMetaField(selection.name.value)) {
      return 0;
    }
    if (!selection.selectionSet || limit === 1) {
      return 1;
    }
    return 1 + depthOf(selection.selectionSet, fragmentDepth, limit - 1);
  }
  if (selection.kind === Kind.INLINE_FRAGMENT) {
    return depthOf(selection.selectionSet, fragmentDepth, limit);
  }
  return Math.min(fragmentDepth(selection.name.value), limit);
}

/**
 * Rejects, before any resolver runs, operations that ask for too many root
 * fields (aliases included) or nest too deep. Apollo reports it as a
 * validation failure, which the API answers as BAD_USER_INPUT.
 */
export const operationLimitsRule: ValidationRule = (context) => {
  // Memoized so a fragment spread many times is measured once.
  const fragmentDepths = new Map<string, number>();
  const fragmentDepth = (name: string): number => {
    const known = fragmentDepths.get(name);
    if (known !== undefined) {
      return known;
    }
    // A fragment cycle (reported by NoFragmentCycles) adds no depth.
    fragmentDepths.set(name, 0);
    const fragment = context.getFragment(name);
    const depth = fragment
      ? depthOf(fragment.selectionSet, fragmentDepth, DEPTH_LIMIT)
      : 0;
    fragmentDepths.set(name, depth);
    return depth;
  };

  return {
    OperationDefinition(operation) {
      const rootFields = collectRootKeys(
        operation.selectionSet,
        (name) => context.getFragment(name),
        new Set(),
        new Set(),
      ).size;
      if (rootFields > MAX_ROOT_FIELDS) {
        context.reportError(
          new GraphQLError(
            `Operation has ${rootFields} root fields; at most ${MAX_ROOT_FIELDS} are allowed`,
            { nodes: operation },
          ),
        );
      }
      if (
        depthOf(operation.selectionSet, fragmentDepth, DEPTH_LIMIT) > MAX_DEPTH
      ) {
        context.reportError(
          new GraphQLError(
            `Operation is nested deeper than ${MAX_DEPTH} levels`,
            { nodes: operation },
          ),
        );
      }
    },
  };
};

import { ValueTransformer } from 'typeorm';

/** Maps BIGINT columns (returned by pg as strings) to bigint, never through number. */
export const bigintTransformer: ValueTransformer = {
  to: (value: bigint | undefined): string | undefined => value?.toString(),
  from: (value: string): bigint => BigInt(value),
};

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Opens a route or resolver to unauthenticated callers; everything else requires a token. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

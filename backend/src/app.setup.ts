import { INestApplication } from '@nestjs/common';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { requestContext } from './common/middleware/request-context.middleware';
import { createValidationPipe } from './common/validation/validation.pipe';

/**
 * Shared by main.ts and the e2e tests so both run the exact same HTTP pipeline.
 * requestContext is registered with app.use so it runs before the body parser
 * and every request, including malformed ones, gets a request id.
 */
export function configureApp(app: INestApplication): void {
  app.use(requestContext);
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());
}

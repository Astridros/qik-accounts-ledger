import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { EnvironmentVariables } from './config/env.validation';
import { createAppLogger } from './config/logger.config';

function setupSwagger(app: NestExpressApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Qik Accounts & Ledger API')
      .setDescription(
        'REST endpoints of the accounts and ledger API. The domain is served by GraphQL at /graphql, ' +
          'authenticated with the access token returned here in the header `Authorization: Bearer <token>`.',
      )
      .setVersion('0.1.0')
      .addBearerAuth({
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Access token returned by /auth/register or /auth/login',
      })
      .build(),
  );
  SwaggerModule.setup('docs', app, document);
}

async function bootstrap(): Promise<void> {
  // LOG_LEVEL is not validated yet, so bootstrap logs go out in JSON at info level.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: createAppLogger('info'),
    abortOnError: false,
  });
  const config = app.get(ConfigService<EnvironmentVariables, true>);

  app.useLogger(createAppLogger(config.get('LOG_LEVEL', { infer: true })));
  app.enableShutdownHooks();
  configureApp(app);

  if (config.get('NODE_ENV', { infer: true }) !== 'production') {
    setupSwagger(app);
  }

  await app.listen(config.get('PORT', { infer: true }));
}

bootstrap().catch((error: unknown) => {
  createAppLogger('error').error({
    message: 'Application failed to start',
    error: error instanceof Error ? error.message : String(error),
  });
  process.exitCode = 1;
});

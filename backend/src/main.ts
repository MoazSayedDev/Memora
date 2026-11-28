import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.enableShutdownHooks();
  app.use(cookieParser());
  const configuredTrustProxy = process.env.TRUST_PROXY?.trim();
  const trustProxy =
    configuredTrustProxy === undefined || configuredTrustProxy === ''
      ? process.env.NODE_ENV === 'production'
        ? 1
        : 0
      : configuredTrustProxy === 'true'
        ? true
        : configuredTrustProxy === 'false'
          ? false
          : Number.isNaN(Number(configuredTrustProxy))
            ? configuredTrustProxy.includes(',')
              ? configuredTrustProxy.split(',').map((value) => value.trim())
              : configuredTrustProxy
            : Number(configuredTrustProxy);
  app.set('trust proxy', trustProxy);
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Memora API')
    .setDescription('Memora backend API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  // const trustedOrigins = (process.env.TRUSTED_ORIGINS ?? '')
  //   .split(',')
  //   .map((origin) => origin.trim())
  //   .filter(Boolean);

  // app.enableCors({
  //   origin: false,
  //   credentials: true,
  // });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();

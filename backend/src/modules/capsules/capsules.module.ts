import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { PrismaModule } from '../../prisma/prisma.module';
import { AttachmentsModule } from '../attachments/attachments.module';
import { EmailModule } from '../email/email.module';
import { CapsulesController } from './capsules.controller';
import { CapsulesService } from './capsules.service';
import { CapsuleLifecycleEvents } from './capsule-lifecycle-events';
import { CapsuleLifecycleService } from './capsule-lifecycle.service';
import {
  assertCoverImageType,
  MAX_CAPSULE_COVER_SIZE,
} from './cover-image-validation';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    EmailModule,
    AttachmentsModule,
    MulterModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const uploadDirectory = resolve(
          process.cwd(),
          configService.get<string>('UPLOADS_DIR') ?? 'uploads',
        );
        return {
          storage: diskStorage({
            destination: (_request, _file, callback) => {
              const temporaryDirectory = join(uploadDirectory, '.tmp');
              void mkdir(temporaryDirectory, { recursive: true })
                .then(() => callback(null, temporaryDirectory))
                .catch((error: Error) => callback(error, temporaryDirectory));
            },
            filename: (_request, file, callback) => {
              callback(
                null,
                `${randomUUID()}${extname(file.originalname).toLowerCase()}`,
              );
            },
          }),
          fileFilter: (_request, file, callback) => {
            try {
              assertCoverImageType(file.originalname, file.mimetype);
              callback(null, true);
            } catch (error) {
              callback(
                error instanceof Error
                  ? error
                  : new Error('Cover must be a JPEG, PNG, or WebP image'),
                false,
              );
            }
          },
          limits: { fileSize: MAX_CAPSULE_COVER_SIZE },
        };
      },
    }),
  ],
  controllers: [CapsulesController],
  providers: [CapsulesService, CapsuleLifecycleEvents, CapsuleLifecycleService],
  exports: [CapsulesService, CapsuleLifecycleService, CapsuleLifecycleEvents],
})
export class CapsulesModule {}

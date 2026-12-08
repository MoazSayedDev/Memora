import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ATTACHMENT_STORAGE,
  type AttachmentStorage,
} from '../attachments/attachment-storage.interface';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';

export type SafeUserProfile = {
  id: string;
  username: string | null;
  name: string;
  email: string;
  isEmailVerified: boolean;
};

export type PublicUserProfile = {
  id: string;
  username: string | null;
  name: string;
};

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    @Inject(ATTACHMENT_STORAGE)
    private readonly attachmentStorage: AttachmentStorage,
  ) {}

  async getCurrentProfile(userId: string): Promise<SafeUserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        name: true,
        email: true,
        isEmailVerified: true,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async getPublicProfile(userId: string): Promise<PublicUserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        name: true,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async updateProfile(
    userId: string,
    dto: UpdateUserProfileDto,
  ): Promise<SafeUserProfile> {
    const data: UpdateUserProfileDto = {};
    if (dto.name !== undefined) {
      data.name = dto.name;
    }
    if (dto.username !== undefined) {
      data.username = dto.username;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('At least one profile field is required');
    }

    if (data.username) {
      const existing = await this.prisma.user.findFirst({
        where: {
          username: data.username,
          NOT: { id: userId },
        },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException('Username already exists');
      }
    }

    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data,
        select: {
          id: true,
          username: true,
          name: true,
          email: true,
          isEmailVerified: true,
        },
      });
      return user;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Username already exists');
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('User not found');
      }
      throw error;
    }
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const currentPasswordMatches = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );
    if (!currentPasswordMatches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (await bcrypt.compare(dto.newPassword, user.passwordHash)) {
      throw new BadRequestException(
        'New password must be different from the current password',
      );
    }

    const passwordHash = await bcrypt.hash(
      dto.newPassword,
      this.getBcryptRounds(),
    );
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return { message: 'Password changed successfully' };
  }

  async deleteAccount(
    userId: string,
    dto: DeleteAccountDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, passwordHash: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (
      user.email.trim().toLowerCase() ===
      this.configService.getOrThrow<string>('ADMIN_EMAIL').trim().toLowerCase()
    ) {
      throw new ForbiddenException(
        'Super admin cannot delete their own account',
      );
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!passwordMatches) {
      throw new UnauthorizedException('Password is incorrect');
    }

    const stagedFiles: Array<{ storageKey: string; stagingToken: string }> = [];
    try {
      await this.prisma.$transaction(
        async (tx) => {
          const attachments = await tx.entryAttachment.findMany({
            where: {
              entry: {
                is: {
                  capsuleMember: {
                    is: {
                      OR: [
                        { userId },
                        { capsule: { is: { ownerId: userId } } },
                      ],
                    },
                  },
                },
              },
            },
            select: { fileUrl: true },
          });
          for (const attachment of attachments) {
            const stagingToken = await this.attachmentStorage.stageDelete(
              attachment.fileUrl,
            );
            if (stagingToken) {
              stagedFiles.push({
                storageKey: attachment.fileUrl,
                stagingToken,
              });
            } else {
              this.logger.warn(
                `Attachment file is missing during account deletion: ${attachment.fileUrl}`,
              );
            }
          }

          await tx.user.delete({ where: { id: userId } });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      for (const stagedFile of [...stagedFiles].reverse()) {
        try {
          await this.attachmentStorage.restoreStagedFile(
            stagedFile.storageKey,
            stagedFile.stagingToken,
          );
        } catch (restoreError) {
          this.logger.error(
            `Failed to restore attachment during account deletion for user ${userId}`,
            restoreError instanceof Error
              ? restoreError.stack
              : String(restoreError),
          );
        }
      }
      throw error;
    }

    for (const stagedFile of stagedFiles) {
      try {
        await this.attachmentStorage.finalizeStagedDelete(
          stagedFile.stagingToken,
        );
      } catch (error) {
        this.logger.error(
          `Failed to finalize attachment deletion during account deletion for user ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    return { message: 'Account deleted successfully' };
  }

  private getBcryptRounds(): number {
    const rounds = this.configService.get<number>('BCRYPT_ROUNDS', 12);
    return Number.isInteger(rounds) && rounds >= 10 && rounds <= 14
      ? rounds
      : 12;
  }
}

import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CapsuleStatus, CapsuleType, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ATTACHMENT_STORAGE,
  type AttachmentStorage,
} from '../attachments/attachment-storage.interface';
import { CreateCapsuleDto } from './dto/create-capsule.dto';
import { ListCapsulesDto } from './dto/list-capsules.dto';
import { UpdateCapsuleDto } from './dto/update-capsule.dto';
import {
  assertCoverImageSignature,
  assertCoverImageSize,
  assertCoverImageType,
} from './cover-image-validation';

const capsuleMetadataSelect = {
  id: true,
  ownerId: true,
  name: true,
  description: true,
  cover: true,
  type: true,
  opensAt: true,
  closeAt: true,
  closedAt: true,
  openedAt: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class CapsulesService {
  private readonly logger = new Logger(CapsulesService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ATTACHMENT_STORAGE)
    private readonly storage: AttachmentStorage,
  ) {}

  async create(userId: string, dto: CreateCapsuleDto) {
    const openingDateValue = this.resolveOpeningDateValue(
      dto.openAt,
      dto.openingDate,
    );
    const openingDate = this.parseScheduleDate(openingDateValue, 'Opening');
    const closingDate = this.parseScheduleDate(dto.closeAt, 'Closing');
    this.validateSchedule(closingDate, openingDate);

    const status =
      dto.type === CapsuleType.PERSONAL && !openingDate && !closingDate
        ? CapsuleStatus.DRAFT
        : CapsuleStatus.COLLECTING;

    return this.prisma.$transaction(async (tx) => {
      const capsule = await tx.capsule.create({
        data: {
          ownerId: userId,
          name: dto.title,
          description: dto.description,
          cover: dto.cover,
          type: dto.type,
          opensAt: openingDate,
          closeAt: closingDate,
          status,
        },
        select: capsuleMetadataSelect,
      });

      await tx.capsuleMember.create({
        data: {
          capsuleId: capsule.id,
          userId,
          role: 'OWNER',
        },
      });

      return this.mapMetadata(capsule);
    });
  }

  async findMine(userId: string, query: ListCapsulesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.CapsuleWhereInput = {
      OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.capsule.findMany({
        where,
        select: capsuleMetadataSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.capsule.count({ where }),
    ]);

    return {
      items: items.map((capsule) => this.mapMetadata(capsule)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(userId: string, capsuleId: string) {
    const capsule = await this.prisma.capsule.findFirst({
      where: {
        id: capsuleId,
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      select: capsuleMetadataSelect,
    });
    if (!capsule) {
      throw new NotFoundException('Capsule not found');
    }
    return this.mapMetadata(capsule);
  }

  async uploadCover(
    userId: string,
    capsuleId: string,
    file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('A cover image is required');
    }

    let storedKey: string | undefined;
    let oldCoverKey: string | null = null;
    let stagingToken: string | null = null;
    try {
      const capsule = await this.prisma.capsule.findFirst({
        where: { id: capsuleId, ownerId: userId },
        select: { id: true, cover: true },
      });
      if (!capsule) {
        throw new NotFoundException('Capsule not found');
      }

      assertCoverImageType(file.originalname, file.mimetype);
      assertCoverImageSize(file.size);
      await assertCoverImageSignature(file.path, file.originalname);

      storedKey = `${randomUUID()}${extname(file.originalname).toLowerCase()}`;
      await this.storage.storeTempFile(file.path, storedKey);
      oldCoverKey = this.getStoredCoverKey(capsuleId, capsule.cover);
      if (oldCoverKey) {
        stagingToken = await this.storage.stageDelete(oldCoverKey);
      }

      const coverUrl = this.createCoverUrl(capsuleId, storedKey);
      const updatedCapsule = await this.prisma.$transaction(async (tx) => {
        const result = await tx.capsule.updateMany({
          where: {
            id: capsuleId,
            ownerId: userId,
            cover: capsule.cover,
          },
          data: { cover: coverUrl },
        });
        if (result.count === 0) {
          throw new BadRequestException(
            'Capsule cover changed; refresh and try again',
          );
        }
        const updated = await tx.capsule.findFirst({
          where: { id: capsuleId, ownerId: userId },
          select: capsuleMetadataSelect,
        });
        if (!updated) {
          throw new NotFoundException('Capsule not found');
        }
        return this.mapMetadata(updated);
      });

      if (stagingToken) {
        await this.finalizeStagedCoverDelete(stagingToken, oldCoverKey);
      }
      return updatedCapsule;
    } catch (error) {
      if (stagingToken && oldCoverKey) {
        try {
          await this.storage.restoreStagedFile(oldCoverKey, stagingToken);
        } catch (restoreError) {
          this.logger.error(
            `Failed to restore capsule cover for ${capsuleId}`,
            restoreError instanceof Error
              ? restoreError.stack
              : String(restoreError),
          );
        }
      }
      if (storedKey) {
        try {
          await this.storage.delete(storedKey);
        } catch (cleanupError) {
          this.logger.error(
            `Failed to clean up capsule cover ${storedKey}`,
            cleanupError instanceof Error
              ? cleanupError.stack
              : String(cleanupError),
          );
        }
      }
      throw error;
    } finally {
      try {
        await this.storage.deleteTempFile(file.path);
      } catch (cleanupError) {
        this.logger.error(
          `Failed to clean up temporary capsule cover ${file.filename}`,
          cleanupError instanceof Error
            ? cleanupError.stack
            : String(cleanupError),
        );
      }
    }
  }

  async deleteCover(userId: string, capsuleId: string) {
    const capsule = await this.prisma.capsule.findFirst({
      where: { id: capsuleId, ownerId: userId },
      select: { id: true, cover: true },
    });
    if (!capsule) {
      throw new NotFoundException('Capsule not found');
    }
    if (!capsule.cover) {
      return this.findOwnedMetadata(capsuleId, userId);
    }

    const oldCoverKey = this.getStoredCoverKey(capsuleId, capsule.cover);
    const stagingToken = oldCoverKey
      ? await this.storage.stageDelete(oldCoverKey)
      : null;
    let updatedCapsule: ReturnType<typeof this.mapMetadata>;
    try {
      updatedCapsule = await this.prisma.$transaction(async (tx) => {
        const result = await tx.capsule.updateMany({
          where: {
            id: capsuleId,
            ownerId: userId,
            cover: capsule.cover,
          },
          data: { cover: null },
        });
        if (result.count === 0) {
          throw new BadRequestException(
            'Capsule cover changed; refresh and try again',
          );
        }
        const updated = await tx.capsule.findFirst({
          where: { id: capsuleId, ownerId: userId },
          select: capsuleMetadataSelect,
        });
        if (!updated) {
          throw new NotFoundException('Capsule not found');
        }
        return this.mapMetadata(updated);
      });
    } catch (error) {
      if (stagingToken && oldCoverKey) {
        try {
          await this.storage.restoreStagedFile(oldCoverKey, stagingToken);
        } catch (restoreError) {
          this.logger.error(
            `Failed to restore capsule cover for ${capsuleId}`,
            restoreError instanceof Error
              ? restoreError.stack
              : String(restoreError),
          );
        }
      }
      throw error;
    }

    if (stagingToken) {
      await this.finalizeStagedCoverDelete(stagingToken, oldCoverKey);
    }
    return updatedCapsule;
  }

  async getCover(userId: string, capsuleId: string) {
    const capsule = await this.prisma.capsule.findFirst({
      where: {
        id: capsuleId,
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      select: { cover: true },
    });
    if (!capsule) {
      throw new NotFoundException('Capsule not found');
    }
    const storageKey = this.getStoredCoverKey(capsuleId, capsule.cover);
    if (!storageKey) {
      throw new NotFoundException('Capsule cover not found');
    }

    try {
      return {
        stream: await this.storage.openReadStream(storageKey),
        mimeType: this.getCoverMimeType(storageKey),
      };
    } catch (error) {
      if (this.getErrorCode(error) === 'ENOENT') {
        throw new NotFoundException('Capsule cover not found');
      }
      throw error;
    }
  }

  async update(userId: string, capsuleId: string, dto: UpdateCapsuleDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one capsule field is required');
    }

    const capsule = await this.prisma.capsule.findFirst({
      where: { id: capsuleId, ownerId: userId },
      select: { id: true, status: true, closeAt: true },
    });
    if (!capsule) {
      throw new NotFoundException('Capsule not found');
    }
    if (capsule.status === CapsuleStatus.OPEN) {
      throw new BadRequestException('Opened capsules cannot be updated');
    }
    if (capsule.status === CapsuleStatus.CANCELLED) {
      throw new BadRequestException('Cancelled capsules cannot be updated');
    }

    let openingDate: Date | undefined;
    if (dto.openingDate !== undefined) {
      this.assertTimezone(dto.openingDate, 'Opening');
      openingDate = new Date(dto.openingDate);
      this.validateOpeningDate(openingDate, capsule.closeAt);
    }

    const data: Prisma.CapsuleUpdateManyMutationInput = {};
    if (dto.title !== undefined) data.name = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.type !== undefined) {
      data.type = dto.type;
      if (
        dto.type === CapsuleType.GROUP &&
        capsule.status === CapsuleStatus.DRAFT
      ) {
        data.status = CapsuleStatus.COLLECTING;
      }
    }
    if (openingDate !== undefined) {
      data.opensAt = openingDate;
      if (openingDate && capsule.status === CapsuleStatus.DRAFT) {
        data.status = CapsuleStatus.COLLECTING;
      }
    }
    if (dto.cover !== undefined) data.cover = dto.cover;

    const result = await this.prisma.capsule.updateMany({
      where: {
        id: capsuleId,
        ownerId: userId,
        status: { in: [CapsuleStatus.DRAFT, CapsuleStatus.COLLECTING] },
      },
      data,
    });
    if (result.count === 0) {
      throw new BadRequestException(
        'Capsule lifecycle changed; refresh and try again',
      );
    }

    return this.findOwnedMetadata(capsuleId, userId);
  }

  async cancel(userId: string, capsuleId: string) {
    const capsule = await this.prisma.capsule.findFirst({
      where: { id: capsuleId, ownerId: userId },
      select: { id: true, status: true },
    });
    if (!capsule) {
      throw new NotFoundException('Capsule not found');
    }
    if (capsule.status === CapsuleStatus.CANCELLED) {
      return this.findOwnedMetadata(capsuleId, userId);
    }
    if (capsule.status === CapsuleStatus.OPEN) {
      throw new BadRequestException('Opened capsules cannot be cancelled');
    }

    const result = await this.prisma.capsule.updateMany({
      where: {
        id: capsuleId,
        ownerId: userId,
        status: { in: [CapsuleStatus.DRAFT, CapsuleStatus.COLLECTING] },
      },
      data: { status: CapsuleStatus.CANCELLED },
    });
    if (result.count === 0) {
      throw new BadRequestException(
        'Capsule lifecycle changed; refresh and try again',
      );
    }
    return this.findOwnedMetadata(capsuleId, userId);
  }

  async remove(userId: string, capsuleId: string) {
    return this.prisma.$transaction(async (tx) => {
      const capsule = await tx.capsule.findFirst({
        where: { id: capsuleId, ownerId: userId },
        select: {
          id: true,
          status: true,
          members: {
            select: {
              id: true,
              entries: {
                select: {
                  id: true,
                  attachments: { select: { id: true } },
                },
              },
            },
          },
          invitations: { select: { id: true } },
        },
      });
      if (!capsule) {
        throw new NotFoundException('Capsule not found');
      }
      if (capsule.status === CapsuleStatus.OPEN) {
        throw new BadRequestException('Opened capsules cannot be deleted');
      }

      const hasContent = capsule.members.some((member) =>
        member.entries.some(
          (entry) => entry.attachments.length > 0 || entry.id !== undefined,
        ),
      );
      if (hasContent) {
        throw new BadRequestException(
          'Capsules containing user-generated content cannot be deleted',
        );
      }

      await tx.invitationLink.deleteMany({
        where: { capsuleId: capsule.id },
      });
      await tx.capsuleMember.deleteMany({
        where: { capsuleId: capsule.id },
      });
      await tx.capsuleRemovedMember.deleteMany({
        where: { capsuleId: capsule.id },
      });
      await tx.capsule.delete({
        where: { id: capsule.id },
      });
      return { message: 'Capsule deleted successfully' };
    });
  }

  private async findOwnedMetadata(capsuleId: string, userId: string) {
    const capsule = await this.prisma.capsule.findFirst({
      where: { id: capsuleId, ownerId: userId },
      select: capsuleMetadataSelect,
    });
    if (!capsule) {
      throw new NotFoundException('Capsule not found');
    }
    return this.mapMetadata(capsule);
  }

  private createCoverUrl(capsuleId: string, storageKey: string) {
    return `/capsules/${capsuleId}/cover?key=${encodeURIComponent(storageKey)}`;
  }

  private getStoredCoverKey(capsuleId: string, cover: string | null) {
    if (!cover) {
      return null;
    }

    try {
      const url = new URL(cover, 'http://memora.local');
      if (
        url.origin !== 'http://memora.local' ||
        url.pathname !== `/capsules/${capsuleId}/cover`
      ) {
        return null;
      }
      const storageKey = url.searchParams.get('key');
      return storageKey &&
        /^[0-9a-f-]{36}\.(?:jpg|jpeg|png|webp)$/i.test(storageKey)
        ? storageKey
        : null;
    } catch {
      return null;
    }
  }

  private getCoverMimeType(storageKey: string) {
    const extension = extname(storageKey).toLowerCase();
    switch (extension) {
      case '.jpg':
      case '.jpeg':
        return 'image/jpeg';
      case '.png':
        return 'image/png';
      case '.webp':
        return 'image/webp';
      default:
        throw new NotFoundException('Capsule cover not found');
    }
  }

  private async finalizeStagedCoverDelete(
    stagingToken: string,
    storageKey: string | null,
  ) {
    try {
      await this.storage.finalizeStagedDelete(stagingToken);
    } catch (error) {
      this.logger.error(
        `Failed to finalize capsule cover deletion for ${storageKey}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private getErrorCode(error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string'
    ) {
      return error.code;
    }
    return undefined;
  }

  private resolveOpeningDateValue(
    openAt?: string,
    openingDate?: string,
  ): string | undefined {
    if (
      openAt !== undefined &&
      openingDate !== undefined &&
      new Date(openAt).getTime() !== new Date(openingDate).getTime()
    ) {
      throw new BadRequestException(
        'openAt and openingDate must have the same value',
      );
    }
    return openAt ?? openingDate;
  }

  private parseScheduleDate(value: string | null | undefined, label: string) {
    if (value === undefined || value === null) {
      return null;
    }
    this.assertTimezone(value, label);
    const date = new Date(value);
    this.validateFutureDate(date, label);
    return date;
  }

  private assertTimezone(value: string, label: string) {
    if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
      throw new BadRequestException(`${label} date must include a timezone`);
    }
  }

  private validateSchedule(closeAt: Date | null, openAt: Date | null) {
    if (closeAt && !openAt) {
      throw new BadRequestException(
        'An opening date is required when a closing date is configured',
      );
    }
    if (closeAt && openAt && openAt.getTime() <= closeAt.getTime()) {
      throw new BadRequestException('openAt must be later than closeAt');
    }
  }

  private validateOpeningDate(openingDate: Date, closeAt: Date | null) {
    this.validateFutureDate(openingDate, 'Opening');
    if (closeAt && openingDate.getTime() <= closeAt.getTime()) {
      throw new BadRequestException('Opening date must be later than closeAt');
    }
  }

  private validateFutureDate(date: Date, label: string) {
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      throw new BadRequestException(`${label} date must be in the future`);
    }
  }

  private mapMetadata(capsule: {
    id: string;
    ownerId: string;
    name: string;
    description: string | null;
    cover: string | null;
    type: CapsuleType;
    opensAt: Date | null;
    closeAt: Date | null;
    closedAt: Date | null;
    openedAt: Date | null;
    status: CapsuleStatus;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: capsule.id,
      ownerId: capsule.ownerId,
      title: capsule.name,
      description: capsule.description,
      cover: capsule.cover,
      type: capsule.type,
      openAt: capsule.opensAt,
      openingDate: capsule.opensAt,
      closeAt: capsule.closeAt,
      closedAt: capsule.closedAt,
      openedAt: capsule.openedAt,
      status: capsule.status,
      createdAt: capsule.createdAt,
      updatedAt: capsule.updatedAt,
    };
  }
}

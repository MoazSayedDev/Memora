import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CapsuleStatus, Prisma } from '@prisma/client';
import {
  ATTACHMENT_STORAGE,
  type AttachmentStorage,
} from '../attachments/attachment-storage.interface';
import { assertCapsuleAcceptsContent } from '../capsules/capsule-lifecycle.policy';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { CreateEntryDto } from './dto/create-entry.dto';
import { QueryEntriesDto } from './dto/query-entries.dto';
import { UpdateEntryDto } from './dto/update-entry.dto';

const entrySelect = {
  id: true,
  text: true,
  createdAt: true,
  updatedAt: true,
  capsuleMember: {
    select: {
      capsuleId: true,
      userId: true,
      user: {
        select: {
          id: true,
          name: true,
          username: true,
        },
      },
    },
  },
} as const;

type PrismaReader = Pick<Prisma.TransactionClient, 'capsule'>;
type EntryResponse = {
  id: string;
  text: string | null;
  capsuleId: string;
  author: { id: string; username: string | null; name: string };
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class EntriesService {
  private readonly logger = new Logger(EntriesService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ATTACHMENT_STORAGE)
    private readonly attachmentStorage: AttachmentStorage,
    private readonly emailService: EmailService,
  ) {}

  async create(
    capsuleId: string,
    userId: string,
    dto: CreateEntryDto,
  ): Promise<EntryResponse> {
    let result: {
      entry: EntryResponse;
      notification?: {
        ownerEmail: string;
        capsuleTitle: string;
        authorName: string;
      };
    };
    try {
      result = await this.prisma.$transaction(
        async (tx) => {
          const capsule = await this.findAccessibleCapsule(
            tx,
            capsuleId,
            userId,
          );
          assertCapsuleAcceptsContent(capsule.status);

          const membership = capsule.members[0];
          if (!membership) {
            throw new ForbiddenException(
              'A capsule membership is required to create entries',
            );
          }

          const entry = await tx.capsuleEntry.create({
            data: {
              capsuleMemberId: membership.id,
              text: dto.text,
            },
            select: entrySelect,
          });
          return {
            entry: this.mapEntry(entry),
            ...(capsule.ownerId === userId
              ? {}
              : {
                  notification: {
                    ownerEmail: capsule.owner.email,
                    capsuleTitle: capsule.name,
                    authorName: membership.user.name,
                  },
                }),
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.throwForPrismaMutationError(error);
    }

    if (result.notification) {
      try {
        await this.emailService.sendCapsuleEntryAdded(
          result.notification.ownerEmail,
          result.notification.capsuleTitle,
          result.notification.authorName,
        );
      } catch (error) {
        this.logger.error(
          'Entry was created, but capsule owner notification could not be sent',
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
    return result.entry;
  }

  async findAll(capsuleId: string, userId: string, query: QueryEntriesDto) {
    const capsule = await this.findAccessibleCapsule(
      this.prisma,
      capsuleId,
      userId,
    );

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.CapsuleEntryWhereInput = {
      capsuleMember: {
        is: {
          capsuleId,
          ...(capsule.status === CapsuleStatus.OPEN ? {} : { userId }),
        },
      },
    };
    const [entries, total] = await this.prisma.$transaction([
      this.prisma.capsuleEntry.findMany({
        where,
        select: entrySelect,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.capsuleEntry.count({ where }),
    ]);

    return {
      items: entries.map((entry) => this.mapEntry(entry)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(capsuleId: string, entryId: string, userId: string) {
    const capsule = await this.findAccessibleCapsule(
      this.prisma,
      capsuleId,
      userId,
    );

    const entry = await this.prisma.capsuleEntry.findFirst({
      where: {
        id: entryId,
        capsuleMember: {
          is: {
            capsuleId,
            ...(capsule.status === CapsuleStatus.OPEN ? {} : { userId }),
          },
        },
      },
      select: entrySelect,
    });
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }
    return this.mapEntry(entry);
  }

  async update(
    capsuleId: string,
    entryId: string,
    userId: string,
    dto: UpdateEntryDto,
  ) {
    if (dto.text === undefined) {
      throw new BadRequestException('Entry text is required');
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const capsule = await this.findAccessibleCapsule(
            tx,
            capsuleId,
            userId,
          );
          assertCapsuleAcceptsContent(capsule.status);
          const entry = await this.findEntryForMutation(tx, capsuleId, entryId);
          this.assertAuthor(entry.capsuleMember.userId, userId);

          const result = await tx.capsuleEntry.updateMany({
            where: {
              id: entryId,
              capsuleMemberId: entry.capsuleMemberId,
            },
            data: { text: dto.text },
          });
          if (result.count === 0) {
            throw new ConflictException('Entry changed; refresh and try again');
          }

          const updated = await tx.capsuleEntry.findUniqueOrThrow({
            where: { id: entryId },
            select: entrySelect,
          });
          return this.mapEntry(updated);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.throwForPrismaMutationError(error);
    }
  }

  async remove(capsuleId: string, entryId: string, userId: string) {
    const stagedFiles: Array<{ storageKey: string; stagingToken: string }> = [];
    let result: { id: string; deleted: true };
    try {
      result = await this.prisma.$transaction(
        async (tx) => {
          const capsule = await this.findAccessibleCapsule(
            tx,
            capsuleId,
            userId,
          );
          assertCapsuleAcceptsContent(capsule.status);
          const entry = await this.findEntryForMutation(tx, capsuleId, entryId);
          this.assertAuthor(entry.capsuleMember.userId, userId);

          const attachments = await tx.entryAttachment.findMany({
            where: { entryId },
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
                `Attachment file is missing for entry ${entryId}: ${attachment.fileUrl}`,
              );
            }
          }

          await tx.entryAttachment.deleteMany({ where: { entryId } });
          const result = await tx.capsuleEntry.deleteMany({
            where: {
              id: entryId,
              capsuleMemberId: entry.capsuleMemberId,
            },
          });
          if (result.count === 0) {
            throw new ConflictException('Entry changed; refresh and try again');
          }
          return { id: entryId, deleted: true };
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
            `Failed to restore attachment for entry ${entryId}`,
            restoreError instanceof Error ? restoreError.stack : undefined,
          );
        }
      }
      this.throwForPrismaMutationError(error);
    }

    for (const stagedFile of stagedFiles) {
      try {
        await this.attachmentStorage.finalizeStagedDelete(
          stagedFile.stagingToken,
        );
      } catch (error) {
        this.logger.error(
          `Failed to finalize attachment deletion for entry ${entryId}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }

    return result;
  }

  private async findAccessibleCapsule(
    client: PrismaReader,
    capsuleId: string,
    userId: string,
  ) {
    const capsule = await client.capsule.findFirst({
      where: {
        id: capsuleId,
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      select: {
        id: true,
        status: true,
        ownerId: true,
        name: true,
        owner: { select: { email: true } },
        members: {
          where: { userId },
          select: { id: true, user: { select: { name: true } } },
          take: 1,
        },
      },
    });
    if (!capsule) {
      throw new NotFoundException('Capsule not found');
    }
    return capsule;
  }

  private async findEntryForMutation(
    tx: Prisma.TransactionClient,
    capsuleId: string,
    entryId: string,
  ) {
    const entry = await tx.capsuleEntry.findFirst({
      where: {
        id: entryId,
        capsuleMember: { is: { capsuleId } },
      },
      select: {
        id: true,
        capsuleMemberId: true,
        capsuleMember: { select: { userId: true } },
      },
    });
    if (!entry) {
      throw new NotFoundException('Entry not found');
    }
    return entry;
  }

  private assertAuthor(authorId: string, userId: string) {
    if (authorId !== userId) {
      throw new ForbiddenException('Only the entry author can modify it');
    }
  }

  private mapEntry(entry: {
    id: string;
    text: string | null;
    createdAt: Date;
    updatedAt: Date;
    capsuleMember: {
      capsuleId: string;
      userId: string;
      user: { id: string; name: string; username: string | null };
    };
  }) {
    return {
      id: entry.id,
      text: entry.text,
      capsuleId: entry.capsuleMember.capsuleId,
      author: {
        id: entry.capsuleMember.user.id,
        username: entry.capsuleMember.user.username,
        name: entry.capsuleMember.user.name,
      },
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
    };
  }

  private throwForPrismaMutationError(error: unknown): never {
    const code = this.getPrismaErrorCode(error);
    if (code === 'P2034') {
      throw new ConflictException(
        'Capsule or entry changed; refresh and try again',
      );
    }
    if (code === 'P2003' || code === 'P2025') {
      throw new NotFoundException('Capsule or entry no longer exists');
    }
    throw error;
  }

  private getPrismaErrorCode(error: unknown): string | undefined {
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
}

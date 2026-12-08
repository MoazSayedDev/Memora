/* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalAttachmentStorageService } from '../../../src/modules/attachments/local-attachment-storage.service';
import { EntriesService } from '../../../src/modules/entries/entries.service';

jest.mock('@nestjs/config', () => ({
  ConfigService: class {
    constructor(private readonly values: Record<string, unknown> = {}) {}

    get(key: string) {
      return this.values[key];
    }
  },
}));
jest.mock('@prisma/client', () => ({
  CapsuleStatus: {
    DRAFT: 'DRAFT',
    COLLECTING: 'COLLECTING',
    CLOSED: 'CLOSED',
    OPEN: 'OPEN',
    CANCELLED: 'CANCELLED',
  },
  Prisma: {
    TransactionIsolationLevel: { Serializable: 'Serializable' },
  },
}));
jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: class {},
}));
jest.mock('../../../src/modules/email/email.service', () => ({
  EmailService: class {},
}));

describe('EntriesService', () => {
  const capsuleId = '550e8400-e29b-41d4-a716-446655440001';
  const authorId = '550e8400-e29b-41d4-a716-446655440000';
  const otherId = '550e8400-e29b-41d4-a716-446655440002';
  const entryId = '550e8400-e29b-41d4-a716-446655440003';
  const createdAt = new Date('2026-01-01T00:00:00.000Z');
  let uploadsDirectory: string;
  let storage: LocalAttachmentStorageService;
  const entry = {
    id: entryId,
    text: 'A message to remember',
    createdAt,
    updatedAt: createdAt,
    capsuleMember: {
      capsuleId,
      userId: authorId,
      user: { id: authorId, name: 'Author', username: 'author' },
    },
  };
  let prisma: any;
  let emailService: any;
  let service: EntriesService;

  beforeEach(async () => {
    uploadsDirectory = await mkdtemp(join(tmpdir(), 'memora-entry-test-'));
    storage = new LocalAttachmentStorageService(
      new ConfigService({ UPLOADS_DIR: uploadsDirectory }),
    );
    prisma = {
      capsule: { findFirst: jest.fn() },
      capsuleEntry: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      },
      entryAttachment: {
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      $transaction: jest.fn((operation: unknown) =>
        Array.isArray(operation)
          ? Promise.all(operation)
          : (operation as (tx: typeof prisma) => Promise<unknown>)(prisma),
      ),
    };
    prisma.capsule.findFirst.mockResolvedValue({
      id: capsuleId,
      status: 'COLLECTING',
      ownerId: otherId,
      name: 'Summer',
      owner: { email: 'owner@memora.test' },
      members: [{ id: 'membership-id', user: { name: 'Author' } }],
    });
    emailService = {
      sendCapsuleEntryAdded: jest.fn().mockResolvedValue(undefined),
    };
    service = new EntriesService(prisma, storage, emailService);
  });

  afterEach(async () => {
    await rm(uploadsDirectory, { recursive: true, force: true });
  });

  it('creates an entry attributed to the authenticated capsule member', async () => {
    prisma.capsuleEntry.create.mockResolvedValue(entry);

    await expect(
      service.create(capsuleId, authorId, { text: 'A message to remember' }),
    ).resolves.toMatchObject({
      id: entryId,
      capsuleId,
      author: { id: authorId, name: 'Author', username: 'author' },
    });
    expect(prisma.capsuleEntry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          capsuleMemberId: 'membership-id',
          text: 'A message to remember',
        },
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(emailService.sendCapsuleEntryAdded).toHaveBeenCalledWith(
      'owner@memora.test',
      'Summer',
      'Author',
    );
    expect(emailService.sendCapsuleEntryAdded).toHaveBeenCalledTimes(1);
  });

  it('does not notify other members or include entry content in the creator notice', async () => {
    prisma.capsuleEntry.create.mockResolvedValue(entry);

    await service.create(capsuleId, authorId, { text: 'Private memory text' });

    expect(emailService.sendCapsuleEntryAdded).toHaveBeenCalledTimes(1);
    expect(emailService.sendCapsuleEntryAdded).toHaveBeenCalledWith(
      'owner@memora.test',
      'Summer',
      'Author',
    );
    expect(emailService.sendCapsuleEntryAdded).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'Private memory text',
    );
  });

  it('does not notify the creator when the creator adds an entry', async () => {
    prisma.capsule.findFirst.mockResolvedValueOnce({
      id: capsuleId,
      status: 'COLLECTING',
      ownerId: authorId,
      name: 'Summer',
      owner: { email: 'owner@memora.test' },
      members: [{ id: 'membership-id', user: { name: 'Author' } }],
    });
    prisma.capsuleEntry.create.mockResolvedValue(entry);

    await service.create(capsuleId, authorId, { text: 'Private memory text' });

    expect(emailService.sendCapsuleEntryAdded).not.toHaveBeenCalled();
  });

  it('does not fail entry creation when the owner notification fails', async () => {
    prisma.capsuleEntry.create.mockResolvedValue(entry);
    emailService.sendCapsuleEntryAdded.mockRejectedValue(
      new Error('mail unavailable'),
    );

    await expect(
      service.create(capsuleId, authorId, { text: 'Private memory text' }),
    ).resolves.toHaveProperty('id', entryId);
  });

  it('rejects inaccessible and restricted capsules when creating entries', async () => {
    prisma.capsule.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.create(capsuleId, otherId, { text: 'message' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.capsule.findFirst.mockResolvedValueOnce({
      id: capsuleId,
      status: 'OPEN',
      members: [{ id: 'membership-id' }],
    });
    await expect(
      service.create(capsuleId, authorId, { text: 'message' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.capsuleEntry.create).not.toHaveBeenCalled();
  });

  it('lists entries chronologically for authorized capsule members', async () => {
    prisma.capsuleEntry.findMany.mockResolvedValue([entry]);
    prisma.capsuleEntry.count.mockResolvedValue(1);

    await expect(
      service.findAll(capsuleId, authorId, { page: 1, limit: 20 }),
    ).resolves.toMatchObject({
      items: [{ id: entryId, author: { id: authorId } }],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    expect(prisma.capsuleEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          capsuleMember: { is: { capsuleId, userId: authorId } },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );

    prisma.capsule.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.findAll(capsuleId, otherId, { page: 1, limit: 20 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.capsuleEntry.findMany).toHaveBeenCalledTimes(1);
  });

  it('lists entries from all members after the capsule opens', async () => {
    prisma.capsule.findFirst.mockResolvedValueOnce({
      id: capsuleId,
      status: 'OPEN',
      members: [{ id: 'membership-id' }],
    });
    prisma.capsuleEntry.findMany.mockResolvedValue([entry]);
    prisma.capsuleEntry.count.mockResolvedValue(1);

    await service.findAll(capsuleId, otherId, { page: 1, limit: 20 });

    expect(prisma.capsuleEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { capsuleMember: { is: { capsuleId } } },
      }),
    );
  });

  it('returns an entry only when it belongs to the requested capsule', async () => {
    prisma.capsuleEntry.findFirst.mockResolvedValue(entry);
    await expect(
      service.findOne(capsuleId, entryId, authorId),
    ).resolves.toHaveProperty('capsuleId', capsuleId);
    expect(prisma.capsuleEntry.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          id: entryId,
          capsuleMember: { is: { capsuleId, userId: authorId } },
        },
      }),
    );

    prisma.capsuleEntry.findFirst.mockResolvedValue(null);
    await expect(
      service.findOne(capsuleId, entryId, authorId),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('allows members to read another member’s entry after the capsule opens', async () => {
    prisma.capsule.findFirst.mockResolvedValueOnce({
      id: capsuleId,
      status: 'OPEN',
      members: [{ id: 'membership-id' }],
    });
    prisma.capsuleEntry.findFirst.mockResolvedValue(entry);

    await expect(
      service.findOne(capsuleId, entryId, otherId),
    ).resolves.toHaveProperty('author.id', authorId);
    expect(prisma.capsuleEntry.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: entryId,
          capsuleMember: { is: { capsuleId } },
        },
      }),
    );
  });

  it('updates only the author entry while its capsule remains writable', async () => {
    prisma.capsuleEntry.findFirst.mockResolvedValue({
      id: entryId,
      capsuleMemberId: 'membership-id',
      capsuleMember: { userId: authorId },
    });
    prisma.capsuleEntry.updateMany.mockResolvedValue({ count: 1 });
    prisma.capsuleEntry.findUniqueOrThrow.mockResolvedValue({
      ...entry,
      text: 'Updated',
    });

    await expect(
      service.update(capsuleId, entryId, authorId, { text: 'Updated' }),
    ).resolves.toHaveProperty('text', 'Updated');

    prisma.capsuleEntry.findFirst.mockResolvedValue({
      id: entryId,
      capsuleMemberId: 'membership-id',
      capsuleMember: { userId: authorId },
    });
    await expect(
      service.update(capsuleId, entryId, otherId, { text: 'Changed' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.capsuleEntry.updateMany).toHaveBeenCalledTimes(1);

    prisma.capsule.findFirst.mockResolvedValueOnce({
      id: capsuleId,
      status: 'CANCELLED',
      members: [{ id: 'membership-id' }],
    });
    await expect(
      service.update(capsuleId, entryId, authorId, { text: 'Changed' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('deletes attachment records and the entry atomically for its author', async () => {
    prisma.capsuleEntry.findFirst.mockResolvedValue({
      id: entryId,
      capsuleMemberId: 'membership-id',
      capsuleMember: { userId: authorId },
    });
    prisma.capsuleEntry.deleteMany.mockResolvedValue({ count: 1 });

    await expect(service.remove(capsuleId, entryId, authorId)).resolves.toEqual(
      { id: entryId, deleted: true },
    );
    expect(prisma.entryAttachment.deleteMany).toHaveBeenCalledWith({
      where: { entryId },
    });
    expect(prisma.capsuleEntry.deleteMany).toHaveBeenCalled();
  });

  it('removes attachment files after the entry transaction commits', async () => {
    const fileUrl = 'entry-attachment.jpg';
    const filePath = storage.getFilePath(fileUrl);
    await writeFile(filePath, Buffer.from('attachment'));
    prisma.capsuleEntry.findFirst.mockResolvedValue({
      id: entryId,
      capsuleMemberId: 'membership-id',
      capsuleMember: { userId: authorId },
    });
    prisma.entryAttachment.findMany.mockResolvedValue([{ fileUrl }]);
    prisma.capsuleEntry.deleteMany.mockResolvedValue({ count: 1 });

    await expect(service.remove(capsuleId, entryId, authorId)).resolves.toEqual(
      { id: entryId, deleted: true },
    );

    await expect(readFile(filePath)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(readdir(join(uploadsDirectory, '.trash'))).resolves.toEqual(
      [],
    );
  });

  it('restores staged attachment files when the entry transaction fails', async () => {
    const fileUrl = 'entry-attachment.jpg';
    const filePath = storage.getFilePath(fileUrl);
    const contents = Buffer.from('attachment');
    await writeFile(filePath, contents);
    prisma.capsuleEntry.findFirst.mockResolvedValue({
      id: entryId,
      capsuleMemberId: 'membership-id',
      capsuleMember: { userId: authorId },
    });
    prisma.entryAttachment.findMany.mockResolvedValue([{ fileUrl }]);
    prisma.capsuleEntry.deleteMany.mockRejectedValue(
      new Error('database unavailable'),
    );

    await expect(service.remove(capsuleId, entryId, authorId)).rejects.toThrow(
      'database unavailable',
    );

    await expect(readFile(filePath)).resolves.toEqual(contents);
    await expect(readdir(join(uploadsDirectory, '.trash'))).resolves.toEqual(
      [],
    );
  });

  it('does not delete another author’s entry', async () => {
    prisma.capsuleEntry.findFirst.mockResolvedValue({
      id: entryId,
      capsuleMemberId: 'membership-id',
      capsuleMember: { userId: authorId },
    });

    await expect(
      service.remove(capsuleId, entryId, otherId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.entryAttachment.deleteMany).not.toHaveBeenCalled();
  });
});

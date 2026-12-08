/* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unnecessary-type-assertion */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CapsulesService } from '../../../src/modules/capsules/capsules.service';

jest.mock('@prisma/client', () => ({
  AttachmentType: { IMAGE: 'IMAGE' },
  CapsuleType: { PERSONAL: 'PERSONAL', GROUP: 'GROUP' },
  CapsuleStatus: {
    DRAFT: 'DRAFT',
    COLLECTING: 'COLLECTING',
    CLOSED: 'CLOSED',
    OPEN: 'OPEN',
    CANCELLED: 'CANCELLED',
  },
}));
jest.mock('../../../src/prisma/prisma.service', () => ({
  PrismaService: class {},
}));

describe('CapsulesService', () => {
  const userId = '550e8400-e29b-41d4-a716-446655440000';
  const capsuleId = '550e8400-e29b-41d4-a716-446655440001';
  let temporaryDirectory: string;
  let prisma: any;
  let storage: any;
  let service: CapsulesService;

  const capsule = {
    id: capsuleId,
    ownerId: userId,
    name: 'Summer',
    description: null,
    cover: null,
    type: 'PERSONAL',
    opensAt: new Date('2030-01-01T00:00:00.000Z'),
    status: 'DRAFT',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), 'memora-capsule-cover-'));
    prisma = {
      capsule: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
      },
      capsuleMember: {
        create: jest.fn(),
        deleteMany: jest.fn(),
      },
      invitationLink: { deleteMany: jest.fn() },
      $transaction: jest.fn(),
    };
    storage = {
      storeTempFile: jest.fn(),
      getFilePath: jest.fn(),
      openReadStream: jest.fn(),
      stageDelete: jest.fn().mockResolvedValue(null),
      restoreStagedFile: jest.fn(),
      finalizeStagedDelete: jest.fn(),
      delete: jest.fn(),
      deleteTempFile: jest.fn(),
    };
    service = new CapsulesService(prisma, storage);
  });

  afterEach(async () => {
    await rm(temporaryDirectory, { recursive: true, force: true });
  });

  it('creates a personal capsule and owner membership', async () => {
    prisma.capsule.create.mockResolvedValue(capsule);
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );

    await expect(
      service.create(userId, {
        title: 'Summer',
        type: 'PERSONAL' as any,
        openingDate: '2030-01-01T00:00:00.000Z',
      }),
    ).resolves.toHaveProperty('ownerId', userId);
    expect(prisma.capsuleMember.create).toHaveBeenCalledWith({
      data: { capsuleId, userId, role: 'OWNER' },
    });
  });

  it('creates a group capsule in COLLECTING status', async () => {
    prisma.capsule.create.mockResolvedValue({
      ...capsule,
      type: 'GROUP',
      status: 'COLLECTING',
    });
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );

    await expect(
      service.create(userId, {
        title: 'Group',
        type: 'GROUP' as any,
      }),
    ).resolves.toHaveProperty('status', 'COLLECTING');
  });

  it('starts a scheduled personal capsule in COLLECTING status', async () => {
    const closeAt = new Date(Date.now() + 60_000).toISOString();
    const openAt = new Date(Date.now() + 120_000).toISOString();
    prisma.capsule.create.mockResolvedValue({
      ...capsule,
      status: 'COLLECTING',
      closeAt: new Date(closeAt),
    });
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );

    await service.create(userId, {
      title: 'Scheduled',
      type: 'PERSONAL' as any,
      closeAt,
      openAt,
    });

    expect(prisma.capsule.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          closeAt: new Date(closeAt),
          opensAt: new Date(openAt),
          status: 'COLLECTING',
        }),
      }),
    );
  });

  it('rejects a closing date that is not before the opening date', async () => {
    const openAt = new Date(Date.now() + 60_000).toISOString();
    const closeAt = new Date(Date.now() + 120_000).toISOString();

    await expect(
      service.create(userId, {
        title: 'Invalid schedule',
        type: 'GROUP' as any,
        closeAt,
        openAt,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a past opening date', async () => {
    await expect(
      service.create(userId, {
        title: 'Past',
        type: 'PERSONAL' as any,
        openingDate: '2020-01-01T00:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lists accessible capsules with pagination', async () => {
    prisma.$transaction.mockResolvedValue([[capsule], 1]);

    await expect(
      service.findMine(userId, { page: 1, limit: 20 }),
    ).resolves.toMatchObject({
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
  });

  it('prevents access to an inaccessible capsule', async () => {
    prisma.capsule.findFirst.mockResolvedValue(null);
    await expect(service.findOne(userId, capsuleId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('uploads a validated cover and returns the updated capsule', async () => {
    const filePath = join(temporaryDirectory, 'cover.jpg');
    await writeFile(filePath, Buffer.from([0xff, 0xd8, 0xff, 0x00]));
    const file = {
      path: filePath,
      filename: 'cover.jpg',
      originalname: 'cover.jpg',
      mimetype: 'image/jpeg',
      size: 4,
    } as Express.Multer.File;
    prisma.capsule.findFirst
      .mockResolvedValueOnce({ id: capsuleId, cover: null })
      .mockImplementationOnce(() => ({
        ...capsule,
        cover: prisma.capsule.updateMany.mock.calls[0][0].data.cover,
      }));
    prisma.capsule.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );

    const result = await service.uploadCover(userId, capsuleId, file);

    expect(result.cover).toMatch(
      new RegExp(`^/capsules/${capsuleId}/cover\\?key=`),
    );
    expect(storage.storeTempFile).toHaveBeenCalledWith(
      filePath,
      expect.stringMatching(/^[0-9a-f-]{36}\.jpg$/),
    );
    expect(storage.deleteTempFile).toHaveBeenCalledWith(filePath);
  });

  it('rejects a cover upload from a non-owner', async () => {
    prisma.capsule.findFirst.mockResolvedValue(null);
    const file = {
      path: join(temporaryDirectory, 'cover.jpg'),
      filename: 'cover.jpg',
      originalname: 'cover.jpg',
      mimetype: 'image/jpeg',
      size: 4,
    } as Express.Multer.File;

    await expect(
      service.uploadCover(userId, capsuleId, file),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.storeTempFile).not.toHaveBeenCalled();
    expect(storage.deleteTempFile).toHaveBeenCalledWith(file.path);
  });

  it('rejects unsupported and oversized cover images with clear errors', async () => {
    prisma.capsule.findFirst.mockResolvedValue({ id: capsuleId, cover: null });
    const invalidType = {
      path: join(temporaryDirectory, 'cover.gif'),
      filename: 'cover.gif',
      originalname: 'cover.gif',
      mimetype: 'image/gif',
      size: 4,
    } as Express.Multer.File;
    await expect(
      service.uploadCover(userId, capsuleId, invalidType),
    ).rejects.toThrow('Cover must be a JPEG, PNG, or WebP image');

    const oversized = {
      ...invalidType,
      originalname: 'cover.png',
      mimetype: 'image/png',
      size: 5 * 1024 * 1024 + 1,
    };
    await expect(
      service.uploadCover(userId, capsuleId, oversized),
    ).rejects.toThrow('Cover image must not exceed 5 MB');
    expect(storage.storeTempFile).not.toHaveBeenCalled();
  });

  it('replaces an existing cover and removes the old stored file', async () => {
    const filePath = join(temporaryDirectory, 'cover.webp');
    await writeFile(filePath, Buffer.from('RIFF0000WEBP'));
    const oldKey = '550e8400-e29b-41d4-a716-446655440002.jpg';
    const file = {
      path: filePath,
      filename: 'cover.webp',
      originalname: 'cover.webp',
      mimetype: 'image/webp',
      size: 12,
    } as Express.Multer.File;
    prisma.capsule.findFirst
      .mockResolvedValueOnce({
        id: capsuleId,
        cover: `/capsules/${capsuleId}/cover?key=${oldKey}`,
      })
      .mockImplementationOnce(() => ({
        ...capsule,
        cover: prisma.capsule.updateMany.mock.calls[0][0].data.cover,
      }));
    prisma.capsule.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );
    storage.stageDelete.mockResolvedValue('staging-token');

    await service.uploadCover(userId, capsuleId, file);

    expect(storage.stageDelete).toHaveBeenCalledWith(oldKey);
    expect(storage.finalizeStagedDelete).toHaveBeenCalledWith('staging-token');
  });

  it('deletes only an owned capsule cover and returns the updated capsule', async () => {
    const oldKey = '550e8400-e29b-41d4-a716-446655440002.png';
    prisma.capsule.findFirst
      .mockResolvedValueOnce({
        id: capsuleId,
        cover: `/capsules/${capsuleId}/cover?key=${oldKey}`,
      })
      .mockResolvedValueOnce({ ...capsule, cover: null });
    prisma.capsule.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );
    storage.stageDelete.mockResolvedValue('staging-token');

    await expect(
      service.deleteCover(userId, capsuleId),
    ).resolves.toHaveProperty('cover', null);
    expect(storage.stageDelete).toHaveBeenCalledWith(oldKey);
    expect(storage.finalizeStagedDelete).toHaveBeenCalledWith('staging-token');
  });

  it('rejects deleting a cover from a non-owner', async () => {
    prisma.capsule.findFirst.mockResolvedValue(null);

    await expect(service.deleteCover(userId, capsuleId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(storage.stageDelete).not.toHaveBeenCalled();
  });

  it('prevents updating another owner capsule', async () => {
    prisma.capsule.findFirst.mockResolvedValue(null);
    await expect(
      service.update(userId, capsuleId, { title: 'Changed' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('prevents updates to OPEN and CANCELLED capsules', async () => {
    prisma.capsule.findFirst.mockResolvedValue({ ...capsule, status: 'OPEN' });
    await expect(
      service.update(userId, capsuleId, { title: 'Changed' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    prisma.capsule.findFirst.mockResolvedValue({
      ...capsule,
      status: 'CANCELLED',
    });
    await expect(
      service.update(userId, capsuleId, { title: 'Changed' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('cancels only eligible capsules', async () => {
    prisma.capsule.findFirst
      .mockResolvedValueOnce({ ...capsule, status: 'DRAFT' })
      .mockResolvedValueOnce(capsule);
    prisma.capsule.updateMany.mockResolvedValue({ count: 1 });

    await expect(service.cancel(userId, capsuleId)).resolves.toHaveProperty(
      'status',
      'DRAFT',
    );
  });

  it('prevents cancelling an OPEN capsule', async () => {
    prisma.capsule.findFirst.mockResolvedValue({ ...capsule, status: 'OPEN' });
    await expect(service.cancel(userId, capsuleId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('resets status to COLLECTING when updating to GROUP', async () => {
    prisma.capsule.findFirst
      .mockResolvedValueOnce({ ...capsule, status: 'DRAFT' })
      .mockResolvedValueOnce({
        ...capsule,
        type: 'GROUP',
        status: 'COLLECTING',
      });
    prisma.capsule.updateMany.mockResolvedValue({ count: 1 });

    await service.update(userId, capsuleId, { type: 'GROUP' as any });

    expect(prisma.capsule.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { type: 'GROUP', status: 'COLLECTING' },
      }),
    );
  });

  it('does not move a collecting capsule back to DRAFT when changing to PERSONAL', async () => {
    prisma.capsule.findFirst
      .mockResolvedValueOnce({ ...capsule, status: 'COLLECTING' })
      .mockResolvedValueOnce({ ...capsule, type: 'PERSONAL', status: 'DRAFT' });
    prisma.capsule.updateMany.mockResolvedValue({ count: 1 });

    await service.update(userId, capsuleId, { type: 'PERSONAL' as any });

    expect(prisma.capsule.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { type: 'PERSONAL' },
      }),
    );
  });

  it('leaves status unchanged when updating without a type change', async () => {
    prisma.capsule.findFirst
      .mockResolvedValueOnce({ ...capsule, status: 'COLLECTING' })
      .mockResolvedValueOnce({ ...capsule, status: 'COLLECTING' });
    prisma.capsule.updateMany.mockResolvedValue({ count: 1 });

    await service.update(userId, capsuleId, { title: 'Changed' });

    expect(prisma.capsule.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { name: 'Changed' } }),
    );
  });

  it('is idempotent for repeated cancellation', async () => {
    prisma.capsule.findFirst
      .mockResolvedValueOnce({ ...capsule, status: 'CANCELLED' })
      .mockResolvedValueOnce({ ...capsule, status: 'CANCELLED' });
    await expect(service.cancel(userId, capsuleId)).resolves.toHaveProperty(
      'status',
      'CANCELLED',
    );
  });

  it('does not permanently delete an opened capsule', async () => {
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );
    prisma.capsule.findFirst.mockResolvedValue({
      id: capsuleId,
      status: 'OPEN',
      members: [],
      invitations: [],
    });
    await expect(service.remove(userId, capsuleId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuses to delete capsules that contain entries or attachments', async () => {
    prisma.$transaction.mockImplementation(
      (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma),
    );
    prisma.capsule.findFirst.mockResolvedValue({
      id: capsuleId,
      status: 'COLLECTING',
      members: [
        {
          id: 'membership-id',
          entries: [{ id: 'entry-id', attachments: [{ id: 'attachment-id' }] }],
        },
      ],
      invitations: [],
    });

    await expect(service.remove(userId, capsuleId)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.capsuleMember.deleteMany).not.toHaveBeenCalled();
    expect(prisma.capsule.delete).not.toHaveBeenCalled();
  });
});

import { BadRequestException } from '@nestjs/common';
import { extname } from 'node:path';
import { assertFileSignature } from '../attachments/file-validation';

export const MAX_CAPSULE_COVER_SIZE = 5 * 1024 * 1024;
const COVER_IMAGE_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export function assertCoverImageType(originalName: string, mimeType: string) {
  const extension = extname(originalName).toLowerCase();
  if (COVER_IMAGE_TYPES[extension] !== mimeType) {
    throw new BadRequestException('Cover must be a JPEG, PNG, or WebP image');
  }
}

export function assertCoverImageSize(size: number) {
  if (size > MAX_CAPSULE_COVER_SIZE) {
    throw new BadRequestException('Cover image must not exceed 5 MB');
  }
}

export async function assertCoverImageSignature(
  filePath: string,
  originalName: string,
) {
  try {
    await assertFileSignature(filePath, originalName);
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw new BadRequestException(
        'Cover image content does not match its file type',
      );
    }
    throw error;
  }
}

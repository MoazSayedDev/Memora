import { ApiProperty } from '@nestjs/swagger';

export class UploadCapsuleCoverDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'JPEG, PNG, or WebP image up to 5 MB',
  })
  cover: Express.Multer.File;
}

import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean } from 'class-validator';

export class BlockAdminUserDto {
  @ApiProperty({
    description: 'true blocks the user and revokes sessions; false restores access',
  })
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  blocked: boolean;
}

import {
  ArgumentsHost,
  Body,
  Catch,
  Controller,
  Delete,
  ExceptionFilter,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  PayloadTooLargeException,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CapsulesService } from './capsules.service';
import { CreateCapsuleDto } from './dto/create-capsule.dto';
import { ListCapsulesDto } from './dto/list-capsules.dto';
import { UpdateCapsuleDto } from './dto/update-capsule.dto';
import { UpdateCapsuleScheduleDto } from './dto/update-capsule-schedule.dto';
import { UploadCapsuleCoverDto } from './dto/upload-capsule-cover.dto';
import { CapsuleLifecycleService } from './capsule-lifecycle.service';

@Catch(PayloadTooLargeException)
class CapsuleCoverSizeFilter implements ExceptionFilter {
  catch(_exception: PayloadTooLargeException, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    response.status(HttpStatus.BAD_REQUEST).json({
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'Cover image must not exceed 5 MB',
      error: 'Bad Request',
    });
  }
}

@ApiTags('Capsules')
@ApiBearerAuth()
@Controller('capsules')
export class CapsulesController {
  constructor(
    private readonly capsulesService: CapsulesService,
    private readonly capsuleLifecycleService: CapsuleLifecycleService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a capsule' })
  @ApiResponse({ status: 201, description: 'Capsule created' })
  @ApiResponse({
    status: 400,
    description: 'Invalid capsule data or opening date',
  })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCapsuleDto,
  ) {
    return this.capsulesService.create(user.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List capsules owned by or shared with the current user',
  })
  @ApiResponse({ status: 200, description: 'Paginated capsule list' })
  async findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListCapsulesDto,
  ) {
    return this.capsulesService.findMine(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get capsule metadata by ID' })
  @ApiResponse({ status: 200, description: 'Capsule metadata' })
  @ApiResponse({
    status: 404,
    description: 'Capsule not found or inaccessible',
  })
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.capsulesService.findOne(user.id, id);
  }

  @Get(':id/cover')
  @ApiOperation({ summary: 'Get an uploaded capsule cover image' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiProduces('image/jpeg', 'image/png', 'image/webp')
  @ApiResponse({
    status: 200,
    description: 'Capsule cover image',
    content: {
      'image/jpeg': { schema: { type: 'string', format: 'binary' } },
      'image/png': { schema: { type: 'string', format: 'binary' } },
      'image/webp': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({ status: 404, description: 'Capsule or cover not found' })
  async getCover(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const result = await this.capsulesService.getCover(user.id, id);
    return new StreamableFile(result.stream, { type: result.mimeType });
  }

  @Post(':id/cover')
  @UseInterceptors(FileInterceptor('cover'))
  @UseFilters(CapsuleCoverSizeFilter)
  @ApiOperation({ summary: 'Upload a capsule cover image' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UploadCapsuleCoverDto })
  @ApiResponse({ status: 201, description: 'Capsule cover uploaded' })
  @ApiResponse({
    status: 400,
    description: 'Missing, unsupported, or oversized cover image',
  })
  @ApiResponse({ status: 404, description: 'Capsule not found' })
  async uploadCover(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.capsulesService.uploadCover(user.id, id, file);
  }

  @Delete(':id/cover')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a capsule cover image' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Capsule cover deleted' })
  @ApiResponse({ status: 404, description: 'Capsule not found' })
  async deleteCover(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.capsulesService.deleteCover(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a capsule owned by the current user' })
  @ApiResponse({ status: 200, description: 'Capsule updated' })
  @ApiResponse({
    status: 400,
    description: 'Invalid update or lifecycle state',
  })
  @ApiResponse({
    status: 404,
    description: 'Capsule not found or inaccessible',
  })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCapsuleDto,
  ) {
    return this.capsulesService.update(user.id, id, dto);
  }

  @Patch(':id/schedule')
  @ApiOperation({ summary: 'Update a capsule schedule' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateCapsuleScheduleDto })
  @ApiResponse({ status: 200, description: 'Capsule schedule updated' })
  @ApiResponse({
    status: 400,
    description: 'Invalid schedule or lifecycle state',
  })
  @ApiResponse({
    status: 404,
    description: 'Capsule not found or inaccessible',
  })
  async updateSchedule(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCapsuleScheduleDto,
  ) {
    return this.capsuleLifecycleService.updateSchedule(user.id, id, dto);
  }

  @Post(':id/close')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close a collecting capsule immediately' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Capsule closed' })
  @ApiResponse({ status: 400, description: 'Capsule cannot be closed' })
  @ApiResponse({
    status: 404,
    description: 'Capsule not found or inaccessible',
  })
  async closeNow(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.capsuleLifecycleService.closeNow(user.id, id);
  }

  @Patch(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel a capsule owned by the current user' })
  @ApiResponse({
    status: 200,
    description: 'Capsule cancelled or already cancelled',
  })
  @ApiResponse({ status: 400, description: 'Capsule cannot be cancelled' })
  @ApiResponse({
    status: 404,
    description: 'Capsule not found or inaccessible',
  })
  async cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.capsulesService.cancel(user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Permanently delete an owned capsule without content',
  })
  @ApiResponse({ status: 200, description: 'Capsule deleted' })
  @ApiResponse({
    status: 400,
    description: 'Capsule contains content or cannot be deleted safely',
  })
  @ApiResponse({
    status: 404,
    description: 'Capsule not found or inaccessible',
  })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.capsulesService.remove(user.id, id);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { AdminUsersService } from './admin-users.service';
import { ListAdminUsersDto } from './dto/list-admin-users.dto';
import { AdminUsersListResponseDto } from './dto/admin-users-list-response.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import { BlockAdminUserDto } from './dto/block-admin-user.dto';

@ApiTags('Admin Dashboard')
@ApiBearerAuth()
@Controller('admin')
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get('users')
  @ApiOperation({
    summary: 'List all users for the admin dashboard',
    description:
      'Requires authentication as the configured admin email. Returns public account metadata only.',
  })
  @ApiResponse({
    status: 200,
    description: 'Users ordered by account creation date',
    type: AdminUsersListResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Authentication is required' })
  @ApiResponse({
    status: 403,
    description: 'Only the configured admin email is allowed',
  })
  async listUsers(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAdminUsersDto,
  ) {
    return this.adminUsersService.listUsers(user.id, query);
  }

  @Post('users')
  @ApiOperation({ summary: 'Create a user as the configured super admin' })
  async createUser(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAdminUserDto,
  ) {
    return this.adminUsersService.createUser(user.id, dto);
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Update a user as the configured super admin' })
  async updateUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAdminUserDto,
  ) {
    return this.adminUsersService.updateUser(user.id, id, dto);
  }

  @Patch('users/:id/block')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Block or unblock a user and revoke sessions when blocking' })
  async blockUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BlockAdminUserDto,
  ) {
    return this.adminUsersService.blockUser(user.id, id, dto.blocked);
  }

  @Delete('users/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a user as the configured super admin' })
  async deleteUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.adminUsersService.deleteUser(user.id, id);
  }
}

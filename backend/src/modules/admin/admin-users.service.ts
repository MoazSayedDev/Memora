import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { ListAdminUsersDto } from './dto/list-admin-users.dto';
import { CreateAdminUserDto } from './dto/create-admin-user.dto';
import { UpdateAdminUserDto } from './dto/update-admin-user.dto';

const SUPER_ADMIN_EMAIL = 'memora@memora.com';
const adminUserSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  isEmailVerified: true,
  isBlocked: true,
  createdAt: true,
} as const;

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private async assertSuperAdmin(requestingUserId: string) {
    const requester = await this.prisma.user.findUnique({
      where: { id: requestingUserId },
      select: { email: true },
    });
    if (requester?.email.toLowerCase() !== SUPER_ADMIN_EMAIL) {
      throw new ForbiddenException(
        'Only memora@memora.com can manage users',
      );
    }
  }

  async listUsers(requestingUserId: string, query: ListAdminUsersDto) {
    await this.assertSuperAdmin(requestingUserId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        select: adminUserSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count(),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createUser(requestingUserId: string, dto: CreateAdminUserDto) {
    await this.assertSuperAdmin(requestingUserId);
    const passwordHash = await bcrypt.hash(
      dto.password,
      this.configService.get<number>('BCRYPT_ROUNDS') ?? 12,
    );

    try {
      return await this.prisma.user.create({
        data: {
          name: dto.name,
          username: dto.username,
          email: dto.email.toLowerCase(),
          passwordHash,
          isEmailVerified: dto.isEmailVerified,
          isBlocked: false,
        },
        select: adminUserSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Username or email already exists');
      }
      throw error;
    }
  }

  async updateUser(
    requestingUserId: string,
    targetUserId: string,
    dto: UpdateAdminUserDto,
  ) {
    await this.assertSuperAdmin(requestingUserId);
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one user field is required');
    }

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (
      target.email.toLowerCase() === SUPER_ADMIN_EMAIL &&
      dto.email !== undefined &&
      dto.email.toLowerCase() !== SUPER_ADMIN_EMAIL
    ) {
      throw new BadRequestException(
        'The super admin email memora@memora.com cannot be changed',
      );
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.username !== undefined) data.username = dto.username;
    if (dto.email !== undefined) data.email = dto.email.toLowerCase();
    if (dto.isEmailVerified !== undefined) {
      data.isEmailVerified = dto.isEmailVerified;
    }
    if (dto.password !== undefined) {
      data.passwordHash = await bcrypt.hash(
        dto.password,
        this.configService.get<number>('BCRYPT_ROUNDS') ?? 12,
      );
    }

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: targetUserId },
          data,
          select: adminUserSelect,
        });
        if (dto.password !== undefined) {
          await tx.refreshToken.updateMany({
            where: { userId: targetUserId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        return user;
      });
      return updated;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Username or email already exists');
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

  async blockUser(
    requestingUserId: string,
    targetUserId: string,
    blocked: boolean,
  ) {
    await this.assertSuperAdmin(requestingUserId);
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (target.email.toLowerCase() === SUPER_ADMIN_EMAIL) {
      throw new BadRequestException('The super admin account cannot be blocked');
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { isBlocked: blocked },
        select: adminUserSelect,
      });
      if (blocked) {
        await tx.refreshToken.updateMany({
          where: { userId: targetUserId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return user;
    });
  }

  async deleteUser(requestingUserId: string, targetUserId: string) {
    await this.assertSuperAdmin(requestingUserId);
    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true },
    });
    if (!target) {
      throw new NotFoundException('User not found');
    }
    if (target.email.toLowerCase() === SUPER_ADMIN_EMAIL) {
      throw new BadRequestException('The super admin account cannot be deleted');
    }

    await this.prisma.user.delete({ where: { id: targetUserId } });
    return { message: 'User deleted successfully' };
  }
}

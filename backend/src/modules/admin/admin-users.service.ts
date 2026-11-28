import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { ListAdminUsersDto } from './dto/list-admin-users.dto';

@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async listUsers(requestingUserId: string, query: ListAdminUsersDto) {
    const requester = await this.prisma.user.findUnique({
      where: { id: requestingUserId },
      select: { email: true },
    });
    const adminEmail = this.configService
      .getOrThrow<string>('ADMIN_EMAIL')
      .toLowerCase();
    if (requester?.email.toLowerCase() !== adminEmail) {
      throw new ForbiddenException(
        'Access to the admin dashboard is forbidden',
      );
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          isEmailVerified: true,
          createdAt: true,
        },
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
}

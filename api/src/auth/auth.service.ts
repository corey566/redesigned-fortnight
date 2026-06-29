import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { BootstrapDto, LoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async bootstrap(dto: BootstrapDto) {
    if ((await this.prisma.user.count()) > 0) throw new BadRequestException('Application already initialized');
    const expected = this.config.get<string>('BOOTSTRAP_TOKEN');
    if (expected && dto.bootstrapToken !== expected) throw new UnauthorizedException('Invalid bootstrap token');

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: dto.email.toLowerCase(), name: dto.name, passwordHash: await argon2.hash(dto.password), role: 'OWNER' },
      });
      const workspace = await tx.workspace.create({
        data: {
          name: 'SearchWeave OS', slug: 'default', projectId: this.config.get<string>('DEFAULT_PROJECT_ID'),
          memberships: { create: { userId: user.id, role: 'OWNER' } },
          onboarding: { create: { status: 'IN_PROGRESS', currentStep: 'welcome', startedAt: new Date() } },
        },
      });
      return { user: this.clean(user), workspace, accessToken: await this.sign(user.id, user.email) };
    });
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user || user.disabled || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return { user: this.clean(user), accessToken: await this.sign(user.id, user.email) };
  }

  private sign(id: string, email: string): Promise<string> {
    return this.jwt.signAsync({ sub: id, email });
  }

  private clean<T extends { passwordHash: string }>(user: T): Omit<T, 'passwordHash'> {
    const { passwordHash: _passwordHash, ...safe } = user;
    return safe;
  }
}

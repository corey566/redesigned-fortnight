import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { JwtAuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { WorkspaceGuard } from './workspace.guard';
import { WorkspaceRolesGuard } from './workspace-roles.guard';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({ imports: [ConfigModule], inject: [ConfigService], useFactory: (c: ConfigService) => ({
      secret: c.getOrThrow<string>('JWT_SECRET'), signOptions: { expiresIn: c.get<string>('JWT_EXPIRES_IN', '12h') as any },
    }) }),
  ],
  controllers: [AuthController], providers: [AuthService, JwtStrategy, JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard], exports: [JwtModule, JwtAuthGuard, WorkspaceGuard, WorkspaceRolesGuard],
})
export class AuthModule {}

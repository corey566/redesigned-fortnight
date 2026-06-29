import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { BootstrapDto, LoginDto } from './auth.dto';
import { CurrentUser, AuthUser } from './current-user.decorator';
import { JwtAuthGuard } from './auth.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}
  @Post('bootstrap') bootstrap(@Body() dto: BootstrapDto) { return this.service.bootstrap(dto); }
  @Post('login') login(@Body() dto: LoginDto) { return this.service.login(dto); }
  @Get('me') @UseGuards(JwtAuthGuard) @ApiBearerAuth() me(@CurrentUser() user: AuthUser) { return user; }
}

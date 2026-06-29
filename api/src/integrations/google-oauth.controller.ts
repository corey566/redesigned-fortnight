import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { GoogleOAuthService } from './google-oauth.service';

@ApiTags('OAuth Callbacks')
@Controller('integrations/google')
export class GoogleOAuthController {
  constructor(private readonly google: GoogleOAuthService) {}

  @Get('callback')
  async callback(@Query('code') code: string, @Query('state') state: string, @Res() response: Response) {
    const result = await this.google.handleCallback(code, state);
    if (result.returnUrl) {
      const target = new URL(result.returnUrl);
      target.searchParams.set('integration', 'google');
      target.searchParams.set('status', 'connected');
      return response.redirect(target.toString());
    }
    return response.status(200).json(result);
  }
}

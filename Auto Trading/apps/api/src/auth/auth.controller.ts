import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import type { AuthSession } from '@auto-trader/shared';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) res: { setHeader: (name: string, value: string | string[]) => void },
  ) {
    const result = await this.authService.login(body);
    res.setHeader('Set-Cookie', this.authService.buildSessionCookie(result.token, result.session.expiresAt));
    return result.session;
  }

  @Get('me')
  me(@Req() req: { user?: { token: string; email: string; role: string; expiresAt: string } }) {
    if (!req.user) {
      throw new Error('Authentication required.');
    }

    return req.user;
  }

  @Post('change-password')
  async changePassword(
    @Req() req: { user?: AuthSession },
    @Body() body: unknown,
    @Res({ passthrough: true }) res: { setHeader: (name: string, value: string | string[]) => void },
  ) {
    if (!req.user) {
      throw new Error('Authentication required.');
    }

    const result = await this.authService.changePassword(req.user, body);
    res.setHeader('Set-Cookie', this.authService.buildSessionCookie(result.token, result.session.expiresAt));
    return result.session;
  }

  @Post('logout')
  async logout(
    @Req() req: { authToken?: string },
    @Res({ passthrough: true }) res: { setHeader: (name: string, value: string | string[]) => void },
  ) {
    await this.authService.logout(req.authToken);
    res.setHeader('Set-Cookie', this.authService.clearSessionCookie());
    return { ok: true };
  }
}
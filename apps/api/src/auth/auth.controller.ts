import { Body, Controller, Get, HttpCode, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, AuthenticatedSession } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { PasswordConfirmDto } from './dto/password-confirm.dto';
import { AuthSessionGuard } from './auth-session.guard';
import { parseBearerToken } from './bearer-token';

type AuthRequest = Request & { authSession?: AuthenticatedSession };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  async login(@Body() dto: LoginDto, @Req() request: Request) {
    const session = await this.auth.login(dto.identifier, dto.password, dto.remember === true, request.socket.remoteAddress);
    return { token: session.token, tokenType: 'Bearer', principal: { type: session.principalType, id: session.principalId }, expiresAt: session.expiresAt, confirmedAt: session.confirmedAt };
  }

  @Get('me') @UseGuards(AuthSessionGuard)
  me(@Req() request: AuthRequest) {
    const session = this.requiredSession(request);
    return { principal: { type: session.principalType, id: session.principalId }, session: { id: session.id, issuedAt: session.issuedAt, expiresAt: session.expiresAt, confirmedAt: session.confirmedAt } };
  }

  @Post('password/confirm') @UseGuards(AuthSessionGuard)
  async confirm(@Body() dto: PasswordConfirmDto, @Req() request: AuthRequest) {
    const session = await this.auth.confirmPassword(this.requiredSession(request), dto.password);
    return { confirmedAt: session.confirmedAt };
  }

  @Post('logout') @HttpCode(204)
  async logout(@Req() request: Request): Promise<void> {
    const value = request.headers.authorization;
    const token = parseBearerToken(value);
    if (token) await this.auth.logout(token);
  }

  private requiredSession(request: AuthRequest): AuthenticatedSession {
    if (!request.authSession) throw new UnauthorizedException('Authentication required.');
    return request.authSession;
  }
}

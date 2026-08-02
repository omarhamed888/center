import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

@Injectable()
export class AuthSessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string | undefined>; authSession?: Awaited<ReturnType<AuthService['authenticate']>> }>();
    const value = request.headers.authorization;
    if (!value?.startsWith('Bearer ')) throw new UnauthorizedException('Authentication required.');
    const session = await this.auth.authenticate(value.slice(7));
    if (!session) throw new UnauthorizedException('Authentication required.');
    request.authSession = session;
    return true;
  }
}

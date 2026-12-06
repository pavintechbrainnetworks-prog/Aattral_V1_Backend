import {
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import * as crypto from 'crypto';
import { Request, Response } from 'express';

const OAUTH_STATE_COOKIE = 'oauth_state';

function setStateCookie(res: Response, state: string, isProd: boolean) {
  res.cookie(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 5 * 60 * 1000, // 5 minutes
    path: '/',
  });
}

function readEnvValue(
  config: ConfigService,
  configPath: string,
  envKey: string,
): string {
  const raw = config.get<string>(configPath) || process.env[envKey] || '';
  return raw.trim().replace(/^["']|["']$/g, '');
}

@Injectable()
export class GoogleOAuthGuard extends AuthGuard('google') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const clientId = readEnvValue(this.config, 'google.clientId', 'GOOGLE_CLIENT_ID');
    const clientSecret = readEnvValue(this.config, 'google.clientSecret', 'GOOGLE_CLIENT_SECRET');
    if (!clientId || !clientSecret) {
      console.warn('[GoogleOAuthGuard] Missing Google OAuth env vars:', {
        hasClientId: Boolean(clientId),
        hasClientSecret: Boolean(clientSecret),
      });
      throw new ServiceUnavailableException(
        'Google OAuth is not configured on the server.',
      );
    }
    return super.canActivate(context);
  }

  getAuthenticateOptions(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    // Only generate a new state cookie on the initial redirect (not callback)
    if (!req.query?.code) {
      const state = crypto.randomBytes(24).toString('hex');
      const isProd = this.config.get<string>('nodeEnv') === 'production';
      setStateCookie(res, state, isProd);
      return { state };
    }
    return {};
  }
}

@Injectable()
export class FacebookOAuthGuard extends AuthGuard('facebook') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const appId = readEnvValue(this.config, 'facebook.appId', 'FACEBOOK_APP_ID');
    const appSecret = readEnvValue(this.config, 'facebook.appSecret', 'FACEBOOK_APP_SECRET');
    if (!appId || !appSecret) {
      console.warn('[FacebookOAuthGuard] Missing Facebook OAuth env vars:', {
        hasAppId: Boolean(appId),
        hasAppSecret: Boolean(appSecret),
      });
      throw new ServiceUnavailableException(
        'Facebook OAuth is not configured on the server.',
      );
    }
    return super.canActivate(context);
  }

  getAuthenticateOptions(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    if (!req.query?.code) {
      const state = crypto.randomBytes(24).toString('hex');
      const isProd = this.config.get<string>('nodeEnv') === 'production';
      setStateCookie(res, state, isProd);
      return { state };
    }
    return {};
  }
}

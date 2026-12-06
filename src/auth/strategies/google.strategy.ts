import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Strategy, Profile, VerifyCallback } from 'passport-google-oauth20';
import { OAuthUserProfile } from '../../users/users.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    const clientID =
      (
        config.get<string>('google.clientId') ||
        config.get<string>('GOOGLE_CLIENT_ID') ||
        process.env.GOOGLE_CLIENT_ID ||
        ''
      )
        .trim()
        .replace(/^["']|["']$/g, '') || 'not-configured';
    const clientSecret =
      (
        config.get<string>('google.clientSecret') ||
        config.get<string>('GOOGLE_CLIENT_SECRET') ||
        process.env.GOOGLE_CLIENT_SECRET ||
        ''
      )
        .trim()
        .replace(/^["']|["']$/g, '') || 'not-configured';
    const callbackURL =
      (
        config.get<string>('google.callbackUrl') ||
        config.get<string>('GOOGLE_CALLBACK_URL') ||
        process.env.GOOGLE_CALLBACK_URL ||
        ''
      )
        .trim()
        .replace(/^["']|["']$/g, '') ||
      'http://localhost:5000/api/auth/google/callback';

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['email', 'profile'],
    });
  }

  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    if (!profile?.id) {
      return done(new UnauthorizedException('Invalid Google profile'), false);
    }

    const primaryEmail = profile.emails?.[0];
    const emailVerified = Boolean(
      (primaryEmail as any)?.verified ?? (profile as any)?._json?.email_verified,
    );

    const oauthProfile: OAuthUserProfile = {
      provider: 'google',
      providerId: profile.id,
      name: profile.displayName || profile.name?.givenName || 'Google User',
      email: primaryEmail?.value,
      emailVerified,
      profilePicture: profile.photos?.[0]?.value,
    };

    done(null, oauthProfile);
  }
}

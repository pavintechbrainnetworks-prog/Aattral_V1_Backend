import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Strategy, Profile } from 'passport-facebook';
import { OAuthUserProfile } from '../../users/users.service';

@Injectable()
export class FacebookStrategy extends PassportStrategy(Strategy, 'facebook') {
  constructor(config: ConfigService) {
    const clientID =
      (config.get<string>('facebook.appId') || process.env.FACEBOOK_APP_ID || '')
        .trim()
        .replace(/^["']|["']$/g, '') || 'not-configured';
    const clientSecret =
      (config.get<string>('facebook.appSecret') || process.env.FACEBOOK_APP_SECRET || '')
        .trim()
        .replace(/^["']|["']$/g, '') || 'not-configured';
    const callbackURL =
      (config.get<string>('facebook.callbackUrl') || process.env.FACEBOOK_CALLBACK_URL || '')
        .trim()
        .replace(/^["']|["']$/g, '') ||
      'http://localhost:5000/api/auth/facebook/callback';

    super({
      clientID,
      clientSecret,
      callbackURL,
      authorizationURL: 'https://www.facebook.com/v19.0/dialog/oauth',
      tokenURL: 'https://graph.facebook.com/v19.0/oauth/access_token',
      profileURL:
        'https://graph.facebook.com/v19.0/me?fields=id,name,email,picture.type(large)',
      scope: ['email', 'public_profile'],
      profileFields: ['id', 'displayName', 'emails', 'picture.type(large)'],
    });
  }

  async validate(
    accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: (err: any, user?: any, info?: any) => void,
  ): Promise<void> {
    try {
      if (!accessToken || !profile?.id) {
        return done(
          new UnauthorizedException('Invalid Facebook credentials'),
          false,
        );
      }

      // Validate the Facebook access token & fetch verified profile fields from Graph API
      const graphUrl = `https://graph.facebook.com/v19.0/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(accessToken)}`;
      const res = await fetch(graphUrl);
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.error('[FacebookStrategy] Graph API error:', res.status, errText);
        return done(
          new UnauthorizedException('Failed to verify Facebook access token'),
          false,
        );
      }

      const graphUser = (await res.json()) as {
        id?: string;
        name?: string;
        email?: string;
        picture?: { data?: { url?: string } };
      };

      if (!graphUser?.id || graphUser.id !== profile.id) {
        return done(
          new UnauthorizedException('Facebook profile mismatch'),
          false,
        );
      }

      const email = graphUser.email || profile.emails?.[0]?.value;
      // Facebook Graph API only exposes verified primary emails on /me?fields=email
      const emailVerified = Boolean(graphUser.email);

      const oauthProfile: OAuthUserProfile = {
        provider: 'facebook',
        providerId: graphUser.id,
        name: graphUser.name || profile.displayName || 'Facebook User',
        email,
        emailVerified,
        profilePicture:
          graphUser.picture?.data?.url || profile.photos?.[0]?.value,
      };

      done(null, oauthProfile);
    } catch (err) {
      done(err, false);
    }
  }
}

import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { OAuthExchangeDto } from './dto/oauth-exchange.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { FacebookOAuthGuard, GoogleOAuthGuard } from './guards/oauth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OAuthUserProfile, UserEntity } from '../users/users.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  private getFrontendUrl(): string {
    return (
      this.config.get<string>('frontend.url') || 'http://localhost:5173'
    ).replace(/\/+$/, '');
  }

  private async handleOAuthCallback(req: Request, res: Response) {
    const frontendUrl = this.getFrontendUrl();
    try {
      const expectedState = req.cookies?.oauth_state;
      const returnedState = String(req.query?.state || '');
      res.clearCookie('oauth_state', { path: '/' });

      if (!expectedState || !returnedState || expectedState !== returnedState) {
        return res.redirect(
          `${frontendUrl}/oauth-callback?error=${encodeURIComponent('Invalid OAuth state. Please try again.')}`,
        );
      }

      const profile = req.user as OAuthUserProfile | undefined;
      if (!profile) {
        return res.redirect(
          `${frontendUrl}/oauth-callback?error=${encodeURIComponent('Social authentication failed.')}`,
        );
      }

      const { code, token } = await this.authService.handleOAuthLogin(profile);
      res.cookie('access_token', token, this.authService.getCookieOptions());

      return res.redirect(
        `${frontendUrl}/oauth-callback?code=${encodeURIComponent(code)}`,
      );
    } catch (err: any) {
      const msg = err?.message || 'Social authentication failed.';
      return res.redirect(
        `${frontendUrl}/oauth-callback?error=${encodeURIComponent(msg)}`,
      );
    }
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto);
    res.cookie('access_token', result.token, this.authService.getCookieOptions());
    return { success: true, message: 'Registration successful', data: result };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);
    res.cookie('access_token', result.token, this.authService.getCookieOptions());
    return { success: true, message: 'Login successful', data: result };
  }

  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  async googleAuth() {
    // Redirects to Google OAuth consent screen
  }

  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    return this.handleOAuthCallback(req, res);
  }

  @Get('facebook')
  @UseGuards(FacebookOAuthGuard)
  async facebookAuth() {
    // Redirects to Facebook OAuth consent screen
  }

  @Get('facebook/callback')
  @UseGuards(FacebookOAuthGuard)
  async facebookCallback(@Req() req: Request, @Res() res: Response) {
    return this.handleOAuthCallback(req, res);
  }

  @Post('oauth/exchange')
  @HttpCode(HttpStatus.OK)
  async exchangeOAuthCode(
    @Body() dto: OAuthExchangeDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.exchangeOAuthCode(dto.code);
    res.cookie('access_token', result.token, this.authService.getCookieOptions());
    return { success: true, message: 'OAuth login successful', data: result };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Res({ passthrough: true }) res: Response) {
    const opts = this.authService.getCookieOptions();
    res.clearCookie('access_token', {
      httpOnly: opts.httpOnly,
      secure: opts.secure,
      sameSite: opts.sameSite,
      path: opts.path,
    });
    return { success: true, message: 'Logged out successfully', data: null };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@CurrentUser() user: UserEntity) {
    return { success: true, message: 'Profile retrieved', data: { user } };
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateProfile(
    @CurrentUser() user: UserEntity,
    @Body() dto: UpdateProfileDto,
  ) {
    const result = await this.authService.updateProfile(
      String(user._id),
      dto,
    );
    return { success: true, message: 'Profile updated', data: result };
  }

  @Post('send-otp')
  @HttpCode(HttpStatus.OK)
  async sendOtp(@Body() dto: SendOtpDto) {
    const result = await this.authService.sendOtp(dto);
    return { success: true, message: result.message, data: null };
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() dto: VerifyOtpDto) {
    await this.authService.verifyOtp(dto);
    return { success: true, message: 'OTP verified successfully', data: null };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(dto);
    return { success: true, message: result.message, data: null };
  }
}

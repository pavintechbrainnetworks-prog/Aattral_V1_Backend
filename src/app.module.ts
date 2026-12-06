import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import configuration from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ConversationsModule } from './conversations/conversations.module';
import { ChatModule } from './chat/chat.module';
import { AiModule } from './ai/ai.module';
import { SearchModule } from './search/search.module';

@Controller('health')
class HealthController {
  @Get()
  check() {
    const hasGoogle = Boolean(
      (process.env.GOOGLE_CLIENT_ID || '').trim() &&
        (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
    );
    const hasFacebook = Boolean(
      (process.env.FACEBOOK_APP_ID || '').trim() &&
        (process.env.FACEBOOK_APP_SECRET || '').trim(),
    );
    return {
      ok: true,
      timestamp: new Date().toISOString(),
      oauth: {
        googleConfigured: hasGoogle,
        facebookConfigured: hasFacebook,
      },
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
      load: [configuration],
    }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    DatabaseModule,
    AuthModule,
    UsersModule,
    ConversationsModule,
    ChatModule,
    AiModule,
    SearchModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}

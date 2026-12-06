export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '5000', 10) || 5000,
  mongodbUri: process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/aattral',
  jwt: {
    secret: process.env.JWT_SECRET ?? 'fallback_secret',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  },
  frontend: {
    url: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    callbackUrl:
      process.env.GOOGLE_CALLBACK_URL ??
      'http://localhost:5000/api/auth/google/callback',
  },
  facebook: {
    appId: process.env.FACEBOOK_APP_ID ?? '',
    appSecret: process.env.FACEBOOK_APP_SECRET ?? '',
    callbackUrl:
      process.env.FACEBOOK_CALLBACK_URL ??
      'http://localhost:5000/api/auth/facebook/callback',
  },
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS ?? '10', 10) || 10,
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? '',
    model: process.env.GEMINI_MODEL ?? 'gemini-flash-latest',
  },
  mail: {
    host: process.env.SMTP_HOST ?? 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT ?? '465', 10) || 465,
    secure: (process.env.SMTP_SECURE ?? 'true') === 'true',
    user: process.env.SMTP_USER ?? 'techbrainnetworks@gmail.com',
    pass: process.env.SMTP_PASS ?? '',
    from: process.env.SMTP_FROM ?? '"Techbrain Networks" <techbrainnetworks@gmail.com>',
  },
});

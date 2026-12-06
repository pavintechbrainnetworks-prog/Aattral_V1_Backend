import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

export enum UserRole {
  ADMIN = 'admin',
  USER = 'user',
}

export enum AuthProvider {
  LOCAL = 'local',
  GOOGLE = 'google',
  FACEBOOK = 'facebook',
}

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: false, unique: true, sparse: true, lowercase: true, trim: true, index: true })
  email?: string;

  @Prop({ required: false })
  phone?: string;

  @Prop({ required: false, select: false })
  password?: string;

  @Prop({ required: false, unique: true, sparse: true, index: true })
  googleId?: string;

  @Prop({ required: false, unique: true, sparse: true, index: true })
  facebookId?: string;

  @Prop({ required: false })
  profilePicture?: string;

  @Prop({ type: String, enum: AuthProvider, default: AuthProvider.LOCAL })
  authProvider: AuthProvider;

  @Prop({ default: false })
  emailVerified: boolean;

  @Prop({ type: String, enum: UserRole, default: UserRole.USER })
  role: UserRole;

  @Prop({ default: true })
  active: boolean;

  @Prop({ type: [String], default: [] })
  loginHistory: string[];
}

export const UserSchema = SchemaFactory.createForClass(User);

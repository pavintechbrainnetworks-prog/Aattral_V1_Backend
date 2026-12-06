import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { AuthProvider, User, UserDocument, UserRole } from './schemas/user.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

export interface OAuthUserProfile {
  provider: 'google' | 'facebook';
  providerId: string;
  name: string;
  email?: string;
  emailVerified: boolean;
  profilePicture?: string;
}

export { AuthProvider, UserRole, UserDocument, User };
export type UserEntity = UserDocument;

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly config: ConfigService,
  ) {}

  async findAll(): Promise<UserDocument[]> {
    return this.userModel.find().sort({ createdAt: -1 }).exec();
  }

  async findById(id: string): Promise<UserDocument | null> {
    if (!id || !Types.ObjectId.isValid(id)) {
      return null;
    }
    return this.userModel.findById(id).exec();
  }

  async findByEmail(
    email: string,
    withPassword = false,
  ): Promise<UserDocument | null> {
    if (!email) return null;
    const query = this.userModel.findOne({ email: email.toLowerCase().trim() });
    if (withPassword) {
      query.select('+password');
    }
    return query.exec();
  }

  async create(dto: CreateUserDto): Promise<UserDocument> {
    const existing = await this.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already in use');
    }

    const rounds = this.config.get<number>('bcryptRounds') ?? 10;
    const hashedPassword = await bcrypt.hash(dto.password, rounds);

    const user = new this.userModel({
      name: dto.name.trim(),
      email: dto.email.toLowerCase().trim(),
      phone: dto.phone?.trim(),
      password: hashedPassword,
      role: dto.role ?? UserRole.USER,
      active: true,
      loginHistory: [],
    });

    return user.save();
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserDocument> {
    if (!id || !Types.ObjectId.isValid(id)) {
      throw new NotFoundException('User not found');
    }

    const updatePayload: Record<string, any> = {};
    if (dto.name !== undefined) updatePayload.name = dto.name.trim();
    if (dto.phone !== undefined) updatePayload.phone = dto.phone.trim();
    if (dto.role !== undefined) updatePayload.role = dto.role;
    if (dto.active !== undefined) updatePayload.active = dto.active;

    const user = await this.userModel
      .findByIdAndUpdate(id, { $set: updatePayload }, { new: true })
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async remove(id: string): Promise<void> {
    if (!id || !Types.ObjectId.isValid(id)) {
      throw new NotFoundException('User not found');
    }
    const user = await this.userModel.findByIdAndDelete(id).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
  }

  async toggleActive(id: string): Promise<UserDocument> {
    if (!id || !Types.ObjectId.isValid(id)) {
      throw new NotFoundException('User not found');
    }
    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    user.active = !user.active;
    return user.save();
  }

  async addLoginHistory(id: string, entry: string): Promise<UserDocument> {
    if (!id || !Types.ObjectId.isValid(id)) {
      throw new NotFoundException('User not found');
    }
    const user = await this.userModel
      .findByIdAndUpdate(
        id,
        {
          $push: {
            loginHistory: {
              $each: [entry],
              $slice: -50,
            },
          },
        },
        { new: true },
      )
      .exec();

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async setPassword(id: string, newHashedPassword: string): Promise<void> {
    if (!id || !Types.ObjectId.isValid(id)) {
      throw new NotFoundException('User not found');
    }
    const result = await this.userModel
      .findByIdAndUpdate(id, { password: newHashedPassword })
      .exec();
    if (!result) {
      throw new NotFoundException('User not found');
    }
  }

  /**
   * Find an existing user by OAuth provider ID or safely link by verified email.
   * Never automatically links accounts on an unverified email address.
   */
  async findOrCreateOAuthUser(profile: OAuthUserProfile): Promise<UserDocument> {
    const providerField = profile.provider === 'google' ? 'googleId' : 'facebookId';
    const authProviderEnum =
      profile.provider === 'google' ? AuthProvider.GOOGLE : AuthProvider.FACEBOOK;

    // 1. Look up directly by provider ID
    let user = await this.userModel
      .findOne({ [providerField]: profile.providerId })
      .exec();

    if (user) {
      let dirty = false;
      if (!user.profilePicture && profile.profilePicture) {
        user.profilePicture = profile.profilePicture;
        dirty = true;
      }
      if (!user.name && profile.name) {
        user.name = profile.name.trim();
        dirty = true;
      }
      if (profile.emailVerified && !user.emailVerified) {
        user.emailVerified = true;
        dirty = true;
      }
      if (dirty) {
        await user.save();
      }
      return user;
    }

    // 2. If email is available, check for an existing account
    const normalizedEmail = profile.email?.toLowerCase().trim();
    if (normalizedEmail) {
      const existingByEmail = await this.userModel
        .findOne({ email: normalizedEmail })
        .exec();

      if (existingByEmail) {
        // Security: Never auto-link if the OAuth email is not verified
        if (!profile.emailVerified) {
          throw new ConflictException(
            'An account with this email already exists. Please sign in with your existing method because your social email is not verified.',
          );
        }

        // Safely link provider ID to existing verified-email account
        existingByEmail[providerField] = profile.providerId;
        existingByEmail.emailVerified = true;
        if (!existingByEmail.profilePicture && profile.profilePicture) {
          existingByEmail.profilePicture = profile.profilePicture;
        }
        await existingByEmail.save();
        return existingByEmail;
      }
    }

    // 3. Create new social-login user (no password required)
    const newUser = new this.userModel({
      name: (profile.name || 'Aattral User').trim(),
      ...(normalizedEmail ? { email: normalizedEmail } : {}),
      [providerField]: profile.providerId,
      profilePicture: profile.profilePicture,
      authProvider: authProviderEnum,
      emailVerified: profile.emailVerified,
      role: UserRole.USER,
      active: true,
      loginHistory: [],
    });

    return newUser.save();
  }
}

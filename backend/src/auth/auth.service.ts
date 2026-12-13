import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, type JwtSignOptions } from '@nestjs/jwt';
import { AuthTokenPurpose } from '@prisma/client';
import * as argon2 from 'argon2';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from './mail.service';
import { RegisterDto } from './dto/register.dto';
import {
  ForgotPasswordDto,
  GoogleAuthDto,
  LoginDto,
  RefreshTokenDto,
  ResetPasswordDto,
  UpdateProfileDto,
  VerifyEmailDto,
} from './dto/auth.dtos';

interface SessionMeta {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly mailService: MailService,
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private getAccessSecret(): string {
    return this.config.get<string>('JWT_ACCESS_SECRET') || 'dev-only-change-in-production-access-secret';
  }

  private getRefreshSecret(): string {
    return this.config.get<string>('JWT_REFRESH_SECRET') || 'dev-only-change-in-production-refresh-secret';
  }

  private getRefreshDays(): number {
    const raw = this.config.get<string>('JWT_REFRESH_EXPIRES_IN') || '30d';
    const match = /^(\d+)d$/.exec(raw.trim());
    return match ? Number(match[1]) : 30;
  }

  private async fetchFullUser(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      include: {
        profile: true,
        developerProfile: true,
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const roles = user.userRoles.map((ur) => ur.role.key);
    const permSet = new Set<string>();
    for (const ur of user.userRoles) {
      for (const rp of ur.role.rolePermissions) {
        permSet.add(rp.permission.key);
      }
    }

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      emailVerified: Boolean(user.emailVerifiedAt),
      emailVerifiedAt: user.emailVerifiedAt,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      profile: user.profile,
      developerProfile: user.developerProfile,
      roles,
      permissions: Array.from(permSet),
    };
  }

  private async issueSessionTokens(userId: string, email: string, meta: SessionMeta) {
    const sessionId = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + this.getRefreshDays() * 24 * 60 * 60 * 1000);

    const accessExpiresIn = (this.config.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m') as JwtSignOptions['expiresIn'];
    const refreshExpiresIn = `${this.getRefreshDays()}d` as JwtSignOptions['expiresIn'];

    const accessToken = await this.jwtService.signAsync(
      { sub: userId, email, type: 'access' },
      {
        secret: this.getAccessSecret(),
        expiresIn: accessExpiresIn,
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: userId, jti: sessionId, type: 'refresh' },
      {
        secret: this.getRefreshSecret(),
        expiresIn: refreshExpiresIn,
      },
    );

    await this.prisma.authSession.create({
      data: {
        id: sessionId,
        userId,
        refreshTokenHash: this.hashToken(refreshToken),
        userAgent: meta.userAgent?.slice(0, 500),
        ipAddress: meta.ipAddress?.slice(0, 64),
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  private async createVerificationToken(userId: string, purpose: AuthTokenPurpose, ttlMinutes: number): Promise<string> {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    await this.prisma.verificationToken.create({
      data: {
        userId,
        purpose,
        tokenHash,
        expiresAt,
      },
    });

    return rawToken;
  }

  async register(dto: RegisterDto, meta: SessionMeta) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { email: true, username: true },
    });

    if (existing) {
      if (existing.email === email) {
        throw new ConflictException('Email is already registered');
      }
      throw new ConflictException('Username is already taken');
    }

    const defaultUserRole = await this.prisma.role.findUnique({ where: { key: 'user' } });
    if (!defaultUserRole) {
      throw new BadRequestException('Default user role is not seeded in the database');
    }

    const passwordHash = await argon2.hash(dto.password);

    const createdUser = await this.prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
        isActive: true,
        profile: {
          create: {
            firstName: dto.firstName.trim(),
            lastName: dto.lastName.trim(),
            phone: dto.phone?.trim() || null,
          },
        },
        userRoles: {
          create: {
            roleId: defaultUserRole.id,
          },
        },
      },
    });

    const verifyToken = await this.createVerificationToken(createdUser.id, AuthTokenPurpose.EMAIL_VERIFICATION, 60 * 24);
    await this.mailService.sendVerificationEmail(email, verifyToken);

    const tokens = await this.issueSessionTokens(createdUser.id, createdUser.email, meta);
    const user = await this.fetchFullUser(createdUser.id);

    return {
      user,
      ...tokens,
      tokenType: 'Bearer',
    };
  }

  async login(dto: LoginDto, meta: SessionMeta) {
    const identifier = dto.login.trim().toLowerCase();

    const user = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: identifier }, { username: identifier }],
      },
    });

    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid login credentials');
    }

    const passwordMatches = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid login credentials');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is suspended or inactive');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.issueSessionTokens(user.id, user.email, meta);
    const fullUser = await this.fetchFullUser(user.id);

    return {
      user: fullUser,
      ...tokens,
      tokenType: 'Bearer',
    };
  }

  async refresh(dto: RefreshTokenDto, meta: SessionMeta) {
    let payload: { sub: string; jti: string; type: string };
    try {
      payload = await this.jwtService.verifyAsync(dto.refreshToken, {
        secret: this.getRefreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh' || !payload.jti || !payload.sub) {
      throw new UnauthorizedException('Invalid refresh token payload');
    }

    const session = await this.prisma.authSession.findUnique({
      where: { id: payload.jti },
    });

    if (!session || session.userId !== payload.sub) {
      throw new UnauthorizedException('Session not found');
    }

    if (session.revokedAt) {
      // Reuse detected: revoke all active sessions for safety
      await this.prisma.authSession.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected; all sessions revoked');
    }

    if (session.expiresAt < new Date() || session.refreshTokenHash !== this.hashToken(dto.refreshToken)) {
      throw new UnauthorizedException('Refresh session expired or mismatched');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: session.userId, deletedAt: null, isActive: true },
    });

    if (!user) {
      throw new UnauthorizedException('Account is inactive or unavailable');
    }

    await this.prisma.authSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueSessionTokens(user.id, user.email, meta);
    const fullUser = await this.fetchFullUser(user.id);

    return {
      user: fullUser,
      ...tokens,
      tokenType: 'Bearer',
    };
  }

  async logout(userId: string, refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.prisma.authSession.updateMany({
        where: {
          userId,
          refreshTokenHash: this.hashToken(refreshToken),
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
      return;
    }

    await this.prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<{ verified: boolean }> {
    const tokenHash = this.hashToken(dto.token.trim());
    const record = await this.prisma.verificationToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.purpose !== AuthTokenPurpose.EMAIL_VERIFICATION || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    await this.prisma.$transaction([
      this.prisma.verificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerifiedAt: new Date() },
      }),
    ]);

    return { verified: true };
  }

  async resendVerification(userId: string): Promise<{ sent: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.emailVerifiedAt) {
      return { sent: false };
    }

    const token = await this.createVerificationToken(user.id, AuthTokenPurpose.EMAIL_VERIFICATION, 60 * 24);
    await this.mailService.sendVerificationEmail(user.email, token);
    return { sent: true };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ requested: boolean }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({ where: { email, deletedAt: null } });

    if (user && user.isActive) {
      const token = await this.createVerificationToken(user.id, AuthTokenPurpose.PASSWORD_RESET, 30);
      await this.mailService.sendPasswordResetEmail(user.email, token);
    }

    return { requested: true };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ reset: boolean }> {
    const tokenHash = this.hashToken(dto.token.trim());
    const record = await this.prisma.verificationToken.findUnique({ where: { tokenHash } });

    if (!record || record.purpose !== AuthTokenPurpose.PASSWORD_RESET || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const passwordHash = await argon2.hash(dto.newPassword);

    await this.prisma.$transaction([
      this.prisma.verificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.authSession.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { reset: true };
  }

  async googleLogin(dto: GoogleAuthDto, meta: SessionMeta) {
    const googleClientId = this.config.get<string>('GOOGLE_CLIENT_ID');
    if (!googleClientId) {
      throw new BadRequestException('Google OAuth is not configured on the server');
    }

    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.idToken)}`);
    if (!response.ok) {
      throw new UnauthorizedException('Invalid Google ID token');
    }

    const payload = (await response.json()) as {
      aud?: string;
      sub?: string;
      email?: string;
      email_verified?: string;
      given_name?: string;
      family_name?: string;
      picture?: string;
    };

    if (payload.aud !== googleClientId || !payload.sub || !payload.email || payload.email_verified !== 'true') {
      throw new UnauthorizedException('Google token verification failed');
    }

    const email = payload.email.toLowerCase();
    let user = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ googleId: payload.sub }, { email }],
      },
    });

    if (!user) {
      const defaultRole = await this.prisma.role.findUnique({ where: { key: 'user' } });
      if (!defaultRole) {
        throw new BadRequestException('Default user role not seeded');
      }

      const baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_-]/g, '') || 'user';
      const uniqueUsername = `${baseUsername.slice(0, 36)}_${crypto.randomBytes(3).toString('hex')}`;

      user = await this.prisma.user.create({
        data: {
          email,
          username: uniqueUsername,
          googleId: payload.sub,
          emailVerifiedAt: new Date(),
          isActive: true,
          profile: {
            create: {
              firstName: payload.given_name || 'User',
              lastName: payload.family_name || 'PWA',
              avatarUrl: payload.picture || null,
            },
          },
          userRoles: {
            create: { roleId: defaultRole.id },
          },
        },
      });
    } else {
      if (!user.isActive) {
        throw new ForbiddenException('Account is suspended or inactive');
      }
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: user.googleId ?? payload.sub,
          emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
          lastLoginAt: new Date(),
        },
      });
    }

    const tokens = await this.issueSessionTokens(user.id, user.email, meta);
    const fullUser = await this.fetchFullUser(user.id);

    return {
      user: fullUser,
      ...tokens,
      tokenType: 'Bearer',
    };
  }

  async getMe(userId: string) {
    return this.fetchFullUser(userId);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    await this.prisma.profile.upsert({
      where: { userId },
      update: {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName.trim() } : {}),
        ...(dto.lastName !== undefined ? { lastName: dto.lastName.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio } : {}),
        ...(dto.country !== undefined ? { country: dto.country } : {}),
        ...(dto.city !== undefined ? { city: dto.city } : {}),
        ...(dto.preferredLocale !== undefined ? { preferredLocale: dto.preferredLocale } : {}),
        ...(dto.preferredTheme !== undefined ? { preferredTheme: dto.preferredTheme } : {}),
      },
      create: {
        userId,
        firstName: dto.firstName?.trim() || 'User',
        lastName: dto.lastName?.trim() || 'PWA',
        phone: dto.phone ?? null,
        bio: dto.bio ?? null,
        country: dto.country ?? null,
        city: dto.city ?? null,
        preferredLocale: dto.preferredLocale || 'ar',
        preferredTheme: dto.preferredTheme || 'light',
      },
    });

    return this.fetchFullUser(userId);
  }
}

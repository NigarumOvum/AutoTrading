import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { authChangePasswordRequestSchema, authLoginRequestSchema, authSessionSchema, type AuthChangePasswordRequest, type AuthLoginRequest, type AuthSession, type UserRole } from '@auto-trader/shared';
import { AppConfigService } from '../infrastructure/config.service';
import { DatabaseService } from '../infrastructure/database.service';

type AuthUserRecord = {
  email: string;
  role: UserRole;
  password_hash: string;
};

type AuthSessionRow = {
  token_hash: string;
  email: string;
  role: UserRole;
  expires_at: string | Date;
};

type AuthLoginResult = {
  session: AuthSession;
  token: string;
};

@Injectable()
export class AuthService {
  private readonly sessions = new Map<string, AuthSession>();
  private readonly memoryUsers = new Map<string, { role: UserRole; passwordHash: string }>();

  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
  ) {}

  async initializeUsers(): Promise<void> {
    if (this.config.authCredentials.length === 0) {
      return;
    }

    if (this.database.mode === 'postgres') {
      for (const credential of this.config.authCredentials) {
        await this.database.query(
          `
            INSERT INTO auth_users (email, role, password_hash, updated_at)
            VALUES ($1, $2, $3, NOW())
            ON CONFLICT (email)
            DO UPDATE SET role = EXCLUDED.role, updated_at = NOW()
          `,
          [credential.email, credential.role, this.hashPassword(credential.password)],
        );
      }
      return;
    }

    for (const credential of this.config.authCredentials) {
      const existing = this.memoryUsers.get(credential.email);
      this.memoryUsers.set(credential.email, {
        role: credential.role,
        passwordHash: existing?.passwordHash ?? this.hashPassword(credential.password),
      });
    }
  }

  async login(input: unknown): Promise<AuthLoginResult> {
    const payload = authLoginRequestSchema.parse(input) as AuthLoginRequest;

    if (this.config.authCredentials.length === 0) {
      throw new Error('App credentials are not configured. Set APP_ADMIN_EMAIL and APP_ADMIN_PASSWORD at minimum.');
    }

    const user = await this.findUser(payload.email);
    if (!user || !this.verifyPassword(payload.password, user.password_hash)) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);

    const session = authSessionSchema.parse({
      email: payload.email,
      role: user.role,
      expiresAt: new Date(Date.now() + this.config.authSessionTtlHours * 3_600_000).toISOString(),
    });

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO auth_sessions_secure (token_hash, email, role, expires_at)
          VALUES ($1, $2, $3, $4)
        `,
        [tokenHash, session.email, session.role, session.expiresAt],
      );
      await this.database.query(`UPDATE auth_users SET last_login_at = NOW() WHERE email = $1`, [session.email]);
    } else {
      this.sessions.set(rawToken, session);
    }

    return { session, token: rawToken };
  }

  async getSession(token: string | undefined): Promise<AuthSession | null> {
    if (!token) {
      return null;
    }

    const session = this.database.mode === 'postgres'
      ? await this.getPersistentSession(token)
      : this.sessions.get(token) ?? null;

    if (!session) {
      return null;
    }

    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      await this.logout(token);
      return null;
    }

    return session;
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) {
      return;
    }

    if (this.database.mode === 'postgres') {
      await this.database.query(`DELETE FROM auth_sessions_secure WHERE token_hash = $1`, [this.hashToken(token)]);
      return;
    }

    this.sessions.delete(token);
  }

  async changePassword(session: AuthSession, input: unknown): Promise<AuthLoginResult> {
    const payload = authChangePasswordRequestSchema.parse(input) as AuthChangePasswordRequest;

    if (payload.currentPassword === payload.newPassword) {
      throw new BadRequestException('New password must be different from the current password.');
    }

    const user = await this.findUser(session.email);
    if (!user || !this.verifyPassword(payload.currentPassword, user.password_hash)) {
      throw new UnauthorizedException('Current password is invalid.');
    }

    const nextPasswordHash = this.hashPassword(payload.newPassword);

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          UPDATE auth_users
          SET password_hash = $2,
              updated_at = NOW(),
              last_password_changed_at = NOW()
          WHERE email = $1
        `,
        [session.email, nextPasswordHash],
      );
      await this.database.query(`DELETE FROM auth_sessions_secure WHERE email = $1`, [session.email]);
    } else {
      const existing = this.memoryUsers.get(session.email);
      if (existing) {
        this.memoryUsers.set(session.email, {
          role: existing.role,
          passwordHash: nextPasswordHash,
        });
      }
      for (const [token, storedSession] of this.sessions.entries()) {
        if (storedSession.email === session.email) {
          this.sessions.delete(token);
        }
      }
    }

    return this.login({ email: session.email, password: payload.newPassword });
  }

  private async getPersistentSession(token: string): Promise<AuthSession | null> {
    const rows = await this.database.query<AuthSessionRow>(
      `SELECT token_hash, email, role, expires_at FROM auth_sessions_secure WHERE token_hash = $1`,
      [this.hashToken(token)],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }

    return authSessionSchema.parse({
      email: row.email,
      role: row.role,
      expiresAt: row.expires_at instanceof Date ? row.expires_at.toISOString() : row.expires_at,
    });
  }

  buildSessionCookie(token: string, expiresAt: string): string {
    const parts = [
      `${this.config.authCookieName}=${token}`,
      'HttpOnly',
      'Path=/',
      'SameSite=Strict',
      `Expires=${new Date(expiresAt).toUTCString()}`,
    ];

    if (this.config.authCookieSecure) {
      parts.push('Secure');
    }

    return parts.join('; ');
  }

  clearSessionCookie(): string {
    const parts = [
      `${this.config.authCookieName}=`,
      'HttpOnly',
      'Path=/',
      'SameSite=Strict',
      'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
      'Max-Age=0',
    ];

    if (this.config.authCookieSecure) {
      parts.push('Secure');
    }

    return parts.join('; ');
  }

  private async findUser(email: string): Promise<AuthUserRecord | null> {
    if (this.database.mode === 'postgres') {
      const rows = await this.database.query<AuthUserRecord>(
        `SELECT email, role, password_hash FROM auth_users WHERE email = $1`,
        [email],
      );
      return rows[0] ?? null;
    }

    const user = this.memoryUsers.get(email);
    return user ? { email, role: user.role, password_hash: user.passwordHash } : null;
  }

  private hashPassword(password: string): string {
    const salt = randomUUID();
    const derived = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const [salt, expectedHex] = storedHash.split(':');
    if (!salt || !expectedHex) {
      return false;
    }

    const actual = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { AuthSession, UserRole } from '@auto-trader/shared';
import { AppModule } from './app.module';
import { AuthService } from './auth/auth.service';
import { AppConfigService } from './infrastructure/config.service';

type RequestWithSession = {
  method: string;
  path: string;
  headers: Record<string, string | undefined>;
  cookies?: Record<string, string>;
  user?: AuthSession;
  authToken?: string;
};

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce<Record<string, string>>((accumulator, part) => {
      const separatorIndex = part.indexOf('=');
      if (separatorIndex < 0) {
        return accumulator;
      }

      const key = part.slice(0, separatorIndex).trim();
      const value = decodeURIComponent(part.slice(separatorIndex + 1).trim());
      accumulator[key] = value;
      return accumulator;
    }, {});
}

function hasMutationAccess(role: UserRole): boolean {
  return role === 'admin' || role === 'operator';
}

function isAdminOnlyPath(method: string, path: string): boolean {
  return (
    (method === 'PUT' && path === '/signal-review/policy') ||
    (method === 'POST' && path === '/risk/policies') ||
    (method === 'POST' && path === '/risk/halt')
  );
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.get(AuthService).initializeUsers();
  app.enableCors({
    origin: true,
    credentials: true,
    allowedHeaders: ['Content-Type'],
    methods: ['GET', 'POST', 'PUT', 'OPTIONS'],
  });
  const config = app.get(AppConfigService);
  const authService = app.get(AuthService);

  app.use(async (req: RequestWithSession, res: { status: (code: number) => { json: (body: unknown) => void } }, next: () => void) => {
    const publicPaths = new Set(['/health', '/auth/login']);
    if (req.method === 'OPTIONS' || publicPaths.has(req.path)) {
      next();
      return;
    }

    req.cookies = parseCookies(req.headers.cookie);
    const token = req.cookies[config.authCookieName];
    const session = await authService.getSession(token);

    if (!session) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    if (isAdminOnlyPath(req.method, req.path) && session.role !== 'admin') {
      res.status(403).json({ message: 'Administrator role required.' });
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD' && req.path !== '/auth/logout' && !hasMutationAccess(session.role)) {
      res.status(403).json({ message: 'Read-only session cannot modify trading state.' });
      return;
    }

    req.user = session;
    req.authToken = token;
    next();
  });

  await app.listen(config.apiPort);
}

void bootstrap();
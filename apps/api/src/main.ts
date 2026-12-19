import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { getAccessSecret } from './common/auth/secrets';
import { decideOrigin } from './modules/domains/utils/origin';
import { getDomainConfig } from './modules/domains/utils/config';
import { DomainsService } from './modules/domains/services/domains.service';

async function bootstrap() {
  // a missing or weak signing secret must stop the server at boot, not fail every sign-in with a 500
  getAccessSecret();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('v1');
  // page documents can be large
  app.useBodyParser('json', { limit: '5mb' });
  // The platform's own apps may send cookies. Store pages (tenant subdomains and verified custom
  // domains) may call the public shop routes, but never with cookies.
  const domains = app.get(DomainsService);
  const rules = {
    staticOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000,http://localhost:3001,http://localhost:3004,http://localhost:3005').split(','),
    rootDomain: getDomainConfig().rootDomain,
  };
  app.enableCors(
    (
      req: { headers: { origin?: string } },
      cb: (err: Error | null, options: { origin: boolean; credentials: boolean }) => void,
    ) => {
      decideOrigin(req.headers.origin, rules, (host) => domains.servesHost(host)).then(
        (d) => cb(null, { origin: d.allowed, credentials: d.allowed && d.credentials }),
        () => cb(null, { origin: false, credentials: false }),
      );
    },
  );
  // set TRUST_PROXY=1 behind a load balancer so rate limits see the real client address
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? process.env.API_PORT ?? 4000), process.env.HOST ?? '0.0.0.0');
}

bootstrap();

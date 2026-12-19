import { Controller, Get, Headers, NotFoundException, Query } from '@nestjs/common';
import { assertInternalKey } from '../../../common/auth/internal-guard';
import { DomainsService } from '../services/domains.service';

/** Called by the storefront (which store is this host?) and the edge server (may I get a certificate for this name?). */
@Controller('internal')
export class InternalController {
  constructor(private readonly domains: DomainsService) {}

  @Get('domains/resolve')
  async resolve(@Query('host') host: string, @Headers('x-internal-key') key?: string) {
    assertInternalKey(key);
    const r = await this.domains.resolveHost(host ?? '');
    if (!r) throw new NotFoundException();
    return r;
  }

  // Caddy's "ask" request can only carry a URL, so the key may come as ?key=
  @Get('tls/allow')
  async allow(@Query('domain') domain: string, @Query('key') queryKey?: string, @Headers('x-internal-key') headerKey?: string) {
    assertInternalKey(headerKey ?? queryKey);
    if (!(await this.domains.allowTls(domain ?? ''))) throw new NotFoundException();
    return { ok: true };
  }
}

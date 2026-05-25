import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { PermissionProfile } from '@auto-trader/shared';

@Injectable()
export class BinanceExchangeValidationAdapter {
  async validate(
    apiKey: string,
    apiSecret: string,
    permissionProfile: PermissionProfile,
  ): Promise<{ status: 'validated' | 'rejected'; message: string; details: string[] }> {
    const timestamp = Date.now();
    const query = `timestamp=${timestamp}`;
    const signature = createHmac('sha256', apiSecret).update(query).digest('hex');

    try {
      const response = await Promise.race([
        fetch(`https://api.binance.com/api/v3/account?${query}&signature=${signature}`, {
          headers: {
            'X-MBX-APIKEY': apiKey,
          },
          signal: AbortSignal.timeout(5000),
        }),
        new Promise<Response>((_, reject) => {
          setTimeout(() => reject(new Error('Binance validation timeout.')), 4000);
        }),
      ]);

      if (!response.ok) {
        const message = await response.text();
        return {
          status: 'rejected',
          message: 'Binance credential validation failed.',
          details: [message || response.statusText],
        };
      }

      const payload = (await response.json()) as { canTrade?: boolean; canWithdraw?: boolean; balances?: unknown[] };
      const details = [`Binance account endpoint responded successfully.`, `Balances visible: ${payload.balances?.length ?? 0}.`];

      if (payload.canWithdraw) {
        return {
          status: 'rejected',
          message: 'Binance key allows withdrawals, which is not permitted.',
          details,
        };
      }

      if (permissionProfile.canTrade && payload.canTrade === false) {
        return {
          status: 'rejected',
          message: 'Local trade permission flag does not match Binance account capabilities.',
          details,
        };
      }

      return {
        status: 'validated',
        message: permissionProfile.canTrade
          ? 'Binance credential validated for staged trading workflows.'
          : 'Binance credential validated for observation-only workflows.',
        details,
      };
    } catch (error) {
      return {
        status: permissionProfile.canWithdraw ? 'rejected' : 'validated',
        message: 'Binance live validation could not be completed; falling back to local permission checks.',
        details: [error instanceof Error ? error.message : 'Unknown validation error.'],
      };
    }
  }
}
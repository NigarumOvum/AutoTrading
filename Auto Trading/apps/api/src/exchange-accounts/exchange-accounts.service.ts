import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  exchangeAccountCreateSchema,
  exchangeAccountSchema,
  type ExchangeAccount,
  type ExchangeAccountCreateInput,
  type UserRole,
} from '@auto-trader/shared';
import { BinanceExchangeValidationAdapter } from './adapters/binance-exchange-validation.adapter';
import { DatabaseService } from '../infrastructure/database.service';
import { EventBusService } from '../infrastructure/event-bus.service';

type ExchangeAccountRow = {
  id: string;
  exchange_name: string;
  account_label: string;
  owner_email: string | null;
  environment: 'paper' | 'live';
  api_key_mask: string;
  secret_reference: string;
  permission_profile: ExchangeAccount['permissionProfile'];
  validation_status: ExchangeAccount['validationStatus'];
  validation_message: string;
  validation_details: string[];
  last_validated_at: string | Date | null;
  created_at: string | Date;
};

@Injectable()
export class ExchangeAccountsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly eventBus: EventBusService,
    private readonly binanceValidationAdapter: BinanceExchangeValidationAdapter,
  ) {}

  async list(ownerEmail?: string, role?: UserRole): Promise<ExchangeAccount[]> {
    if (this.database.mode === 'postgres') {
      const rows = !role || role === 'admin'
        ? await this.database.query<ExchangeAccountRow>(
            `
              SELECT
                id,
                exchange_name,
                account_label,
                owner_email,
                environment,
                api_key_mask,
                secret_reference,
                permission_profile,
                validation_status,
                validation_message,
                validation_details,
                last_validated_at,
                created_at
              FROM exchange_accounts
              ORDER BY created_at DESC
            `,
          )
        : await this.database.query<ExchangeAccountRow>(
            `
              SELECT
                id,
                exchange_name,
                account_label,
                owner_email,
                environment,
                api_key_mask,
                secret_reference,
                permission_profile,
                validation_status,
                validation_message,
                validation_details,
                last_validated_at,
                created_at
              FROM exchange_accounts
              WHERE owner_email = $1
              ORDER BY created_at DESC
            `,
            [ownerEmail ?? ''],
          );
      return rows.map((row) => this.mapRow(row));
    }

    return [...this.database.getMemoryStore().exchangeAccounts]
      .filter((account) => !role || role === 'admin' || account.ownerEmail === ownerEmail)
      .reverse();
  }

  async create(input: unknown, ownerEmail?: string): Promise<ExchangeAccount> {
    const payload = exchangeAccountCreateSchema.parse(input);
    const account = this.buildAccount(payload, ownerEmail ?? null);

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO exchange_accounts (
            id,
            exchange_name,
            account_label,
            owner_email,
            environment,
            api_key_mask,
            secret_reference,
            permission_profile,
            validation_status,
            validation_message,
            validation_details,
            last_validated_at,
            created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11::jsonb, $12, $13)
        `,
        [
          account.id,
          account.exchange,
          account.accountLabel,
          account.ownerEmail,
          account.environment,
          account.apiKeyMask,
          account.secretReference,
          JSON.stringify(account.permissionProfile),
          account.validationStatus,
          account.validationMessage,
          JSON.stringify(account.validationDetails),
          account.lastValidatedAt,
          account.createdAt,
        ],
      );
    } else {
      this.database.getMemoryStore().exchangeAccounts.push(account);
      this.database.getMemoryStore().secretStore[account.secretReference] = {
        apiKey: payload.apiKey,
        apiSecret: payload.apiSecret,
      };
    }

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO secret_store (secret_reference, api_key, api_secret)
          VALUES ($1, $2, $3)
          ON CONFLICT (secret_reference)
          DO UPDATE SET api_key = EXCLUDED.api_key, api_secret = EXCLUDED.api_secret
        `,
        [account.secretReference, payload.apiKey, payload.apiSecret],
      );
    }

    await this.eventBus.publish('exchange-account.created', account);
    return exchangeAccountSchema.parse(account);
  }

  async validate(id: string, ownerEmail?: string, role?: UserRole): Promise<ExchangeAccount> {
    const accounts = await this.list(ownerEmail, role);
    const existing = accounts.find((account) => account.id === id);

    if (!existing) {
      throw new Error(`Exchange account ${id} not found.`);
    }

    const validation = await this.validateAgainstExchange(existing);

    const validatedAccount: ExchangeAccount = {
      ...existing,
      validationStatus: validation.status,
      validationMessage: validation.message,
      validationDetails: validation.details,
      lastValidatedAt: new Date().toISOString(),
    };

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          UPDATE exchange_accounts
          SET validation_status = $2,
              validation_message = $3,
              validation_details = $4::jsonb,
              last_validated_at = $5
          WHERE id = $1
        `,
        [
          id,
          validatedAccount.validationStatus,
          validatedAccount.validationMessage,
          JSON.stringify(validatedAccount.validationDetails),
          validatedAccount.lastValidatedAt,
        ],
      );
    } else {
      const store = this.database.getMemoryStore().exchangeAccounts;
      const index = store.findIndex((account) => account.id === id);
      store[index] = validatedAccount;
    }

    await this.eventBus.publish('exchange-account.validated', validatedAccount);
    return validatedAccount;
  }

  private buildAccount(payload: ExchangeAccountCreateInput, ownerEmail: string | null): ExchangeAccount {
    const id = randomUUID();
    const now = new Date().toISOString();

    return {
      id,
      exchange: payload.exchange,
      accountLabel: payload.accountLabel,
      ownerEmail,
      environment: payload.environment,
      apiKeyMask: this.maskApiKey(payload.apiKey),
      secretReference: `local://exchange-accounts/${id}`,
      permissionProfile: payload.permissionProfile,
      validationStatus: 'pending',
      validationMessage: 'Awaiting validation.',
      validationDetails: ['Credential created but not yet tested against exchange-specific rules.'],
      lastValidatedAt: null,
      createdAt: now,
    };
  }

  private mapRow(row: ExchangeAccountRow): ExchangeAccount {
    return exchangeAccountSchema.parse({
      id: row.id,
      exchange: row.exchange_name,
      accountLabel: row.account_label,
      ownerEmail: row.owner_email,
      environment: row.environment,
      apiKeyMask: row.api_key_mask,
      secretReference: row.secret_reference,
      permissionProfile: row.permission_profile,
      validationStatus: row.validation_status,
      validationMessage: row.validation_message,
      validationDetails: row.validation_details,
      lastValidatedAt: row.last_validated_at ? this.toIsoString(row.last_validated_at) : null,
      createdAt: this.toIsoString(row.created_at),
    });
  }

  private async validateAgainstExchange(account: ExchangeAccount): Promise<{
    status: ExchangeAccount['validationStatus'];
    message: string;
    details: string[];
  }> {
    if (account.permissionProfile.canWithdraw) {
      return {
        status: 'rejected',
        message: 'Withdrawal permissions are not allowed for this platform.',
        details: ['Rejecting key because withdrawal capability violates least-privilege policy.'],
      };
    }

    if (!account.permissionProfile.canRead) {
      return {
        status: 'rejected',
        message: 'Read permission is required for reconciliation and validation.',
        details: ['Rejecting key because the account cannot read balances and positions.'],
      };
    }

    const credentials = await this.resolveSecret(account.secretReference);
    if (!credentials) {
      return {
        status: 'rejected',
        message: 'Stored secret material could not be resolved.',
        details: ['Secret reference exists on the account record, but no secret payload was found.'],
      };
    }

    if (account.exchange.toLowerCase() === 'binance') {
      return this.binanceValidationAdapter.validate(credentials.apiKey, credentials.apiSecret, account.permissionProfile);
    }

    return {
      status: 'validated',
      message: account.permissionProfile.canTrade
        ? 'Credential permissions accepted for staged trading workflows.'
        : 'Credential accepted for observation only; trading remains disabled.',
      details: ['No exchange-specific validator is implemented for this venue yet.'],
    };
  }

  private maskApiKey(apiKey: string): string {
    return `${apiKey.slice(0, 4)}...${apiKey.slice(-4)}`;
  }

  private toIsoString(value: string | Date): string {
    return value instanceof Date ? value.toISOString() : value;
  }

  private async resolveSecret(secretReference: string): Promise<{ apiKey: string; apiSecret: string } | null> {
    if (this.database.mode === 'postgres') {
      const rows = await this.database.query<{ api_key: string; api_secret: string }>(
        `SELECT api_key, api_secret FROM secret_store WHERE secret_reference = $1`,
        [secretReference],
      );
      const row = rows[0];
      return row ? { apiKey: row.api_key, apiSecret: row.api_secret } : null;
    }

    return this.database.getMemoryStore().secretStore[secretReference] ?? null;
  }
}
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SettingEntity } from './entities/setting.entity';

const FALLBACK_LOCALE = 'ar';
const SITE_KEYS = [
  'site_name',
  'site_description',
  'site_keywords',
  'site_logo',
  'site_icon',
  'site_background_image',
] as const;

/** SMTP JSON keys that may appear in responses (never mail_password). */
const SMTP_PUBLIC_KEYS = ['mail_host', 'mail_port', 'mail_useremail', 'mail_encryption'] as const;

/** Firebase JSON keys that may appear in responses (never api_key). */
const FIREBASE_PUBLIC_KEYS = ['project_id', 'sender_id', 'app_id'] as const;

@Injectable()
export class GeneralSettingsService {
  constructor(
    @InjectRepository(SettingEntity) private readonly settings: Repository<SettingEntity>,
  ) {}

  /**
   * Read-only non-secret settings snapshot.
   * Secrets (SMTP mail_password, Firebase api_key) are never returned — only *_configured flags.
   */
  async getPublicSettings(locale = FALLBACK_LOCALE) {
    try {
      const rows = await this.settings.find({
        where: { key: In([...SITE_KEYS, 'smtp_settings', 'firebase_settings']) },
        relations: { translations: true },
      });
      const byKey = new Map(rows.map((row) => [row.key, row]));

      const site: Record<string, string | null> = {};
      for (const key of SITE_KEYS) {
        site[key] = this.readTranslatedValue(byKey.get(key), locale);
      }

      const smtpRaw = this.parseJsonValue(byKey.get('smtp_settings'), locale);
      const firebaseRaw = this.parseJsonValue(byKey.get('firebase_settings'), locale);

      return {
        locale,
        site,
        smtp: {
          mail_host: this.publicString(smtpRaw, 'mail_host'),
          mail_port: this.publicString(smtpRaw, 'mail_port'),
          mail_useremail: this.publicString(smtpRaw, 'mail_useremail'),
          mail_encryption: this.publicString(smtpRaw, 'mail_encryption'),
          mail_password_configured: this.hasSecret(smtpRaw, 'mail_password'),
        },
        firebase: {
          project_id: this.publicString(firebaseRaw, 'project_id'),
          sender_id: this.publicString(firebaseRaw, 'sender_id'),
          app_id: this.publicString(firebaseRaw, 'app_id'),
          api_key_configured: this.hasSecret(firebaseRaw, 'api_key'),
        },
      };
    } catch {
      throw new ServiceUnavailableException('General settings service unavailable.');
    }
  }

  /** Unit-test helper: redact a raw SMTP/Firebase JSON object. */
  redactSecrets(raw: Record<string, unknown> | null): {
    publicFields: Record<string, string | null>;
    secretConfigured: Record<string, boolean>;
  } {
    if (!raw) {
      return { publicFields: {}, secretConfigured: {} };
    }
    const publicFields: Record<string, string | null> = {};
    for (const key of [...SMTP_PUBLIC_KEYS, ...FIREBASE_PUBLIC_KEYS]) {
      if (key in raw) publicFields[key] = this.publicString(raw, key);
    }
    return {
      publicFields,
      secretConfigured: {
        mail_password: this.hasSecret(raw, 'mail_password'),
        api_key: this.hasSecret(raw, 'api_key'),
      },
    };
  }

  private readTranslatedValue(row: SettingEntity | undefined, locale: string): string | null {
    if (!row) return null;
    const preferred = row.translations?.find((item) => item.locale === locale)
      ?? row.translations?.[0];
    return preferred?.value ?? null;
  }

  private parseJsonValue(
    row: SettingEntity | undefined,
    locale: string,
  ): Record<string, unknown> | null {
    const raw = this.readTranslatedValue(row, locale);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  }

  private publicString(raw: Record<string, unknown> | null, key: string): string | null {
    if (!raw || !(key in raw)) return null;
    const value = raw[key];
    if (value === null || value === undefined || value === '') return null;
    return String(value);
  }

  private hasSecret(raw: Record<string, unknown> | null, key: string): boolean {
    if (!raw) return false;
    const value = raw[key];
    return value !== null && value !== undefined && String(value).length > 0;
  }
}

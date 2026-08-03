import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { LanguageEntity } from '../languages/entities/language.entity';
import type { UpdateGeneralSettingsDto } from './dto/general-settings.dto';
import { SettingTranslationEntity } from './entities/setting-translation.entity';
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

const SITE_TEXT_KEYS = ['site_name', 'site_description', 'site_keywords'] as const;
const SITE_IMAGE_KEYS = ['site_logo', 'site_icon', 'site_background_image'] as const;
const SITE_IMAGE_TYPES: Record<(typeof SITE_IMAGE_KEYS)[number], string> = {
  site_logo: 'image',
  site_icon: 'image',
  site_background_image: 'image',
};
const SITE_TEXT_TYPES: Record<(typeof SITE_TEXT_KEYS)[number], string> = {
  site_name: 'text',
  site_description: 'text',
  site_keywords: 'fixed',
};

/** SMTP JSON keys that may appear in responses (never mail_password). */
const SMTP_PUBLIC_KEYS = ['mail_host', 'mail_port', 'mail_useremail', 'mail_encryption'] as const;

/** Firebase JSON keys that may appear in responses (never api_key). */
const FIREBASE_PUBLIC_KEYS = ['project_id', 'sender_id', 'app_id'] as const;

@Injectable()
export class GeneralSettingsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(SettingEntity) private readonly settings: Repository<SettingEntity>,
    @InjectRepository(SettingTranslationEntity)
    private readonly translations: Repository<SettingTranslationEntity>,
    @InjectRepository(LanguageEntity) private readonly languages: Repository<LanguageEntity>,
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

      return this.toPublicResponse(locale, site, smtpRaw, firebaseRaw);
    } catch {
      throw new ServiceUnavailableException('General settings service unavailable.');
    }
  }

  /**
   * PATCH/PUT mutations for site/SMTP/Firebase.
   * Write-only secrets are merged when provided and never appear in the response.
   */
  async update(body: UpdateGeneralSettingsDto) {
    const hasSiteText = SITE_TEXT_KEYS.some((key) => body[key] !== undefined);
    const hasSiteImage = SITE_IMAGE_KEYS.some((key) => body[key] !== undefined);
    const hasSmtp = body.smtp !== undefined;
    const hasFirebase = body.firebase !== undefined;
    if (!hasSiteText && !hasSiteImage && !hasSmtp && !hasFirebase) {
      throw new BadRequestException('No settings fields to update.');
    }
    // Laravel Crypt encrypt is not wired; refuse plaintext SMTP secret writes.
    // Omit mail_password to preserve any existing (encrypted or legacy) value.
    if (hasSmtp && body.smtp?.mail_password !== undefined && body.smtp.mail_password !== '') {
      throw new BadRequestException(
        'mail_password updates require Laravel Crypt parity (deferred).',
      );
    }

    try {
      const language = await this.languages.findOne({
        where: { code: body.locale, deletedAt: IsNull() },
      });
      if (!language) {
        throw new BadRequestException('locale is invalid.');
      }

      await this.source.transaction(async (manager) => {
        if (hasSiteText) {
          for (const key of SITE_TEXT_KEYS) {
            const value = body[key];
            if (value === undefined) continue;
            await this.upsertTranslatedSetting(
              manager,
              key,
              SITE_TEXT_TYPES[key],
              body.locale,
              String(value),
            );
          }
        }

        for (const key of SITE_IMAGE_KEYS) {
          if (body[key] === undefined) continue;
          const raw = body[key];
          const path = raw === null || raw === undefined ? null : String(raw).trim();
          await this.upsertTranslatedSetting(
            manager,
            key,
            SITE_IMAGE_TYPES[key],
            body.locale,
            path === '' ? null : path,
          );
        }

        if (hasSmtp && body.smtp) {
          const existing = await this.loadJsonForUpdate(manager, 'smtp_settings', body.locale);
          // Strip any accidental secret keys from public merge; password writes rejected above.
          const next: Record<string, unknown> = {
            mail_host: body.smtp.mail_host,
            mail_port: body.smtp.mail_port,
            mail_useremail: body.smtp.mail_useremail,
            mail_encryption: body.smtp.mail_encryption,
          };
          if (existing && this.hasSecret(existing, 'mail_password')) {
            next.mail_password = existing.mail_password;
          }
          await this.upsertTranslatedSetting(
            manager,
            'smtp_settings',
            'json',
            body.locale,
            JSON.stringify(next),
          );
        }

        if (hasFirebase && body.firebase) {
          const existing = await this.loadJsonForUpdate(manager, 'firebase_settings', body.locale);
          const next: Record<string, unknown> = {
            project_id: body.firebase.project_id,
            sender_id: body.firebase.sender_id,
            app_id: body.firebase.app_id,
          };
          if (body.firebase.api_key !== undefined && body.firebase.api_key !== '') {
            next.api_key = body.firebase.api_key;
          } else if (existing && this.hasSecret(existing, 'api_key')) {
            next.api_key = existing.api_key;
          }
          await this.upsertTranslatedSetting(
            manager,
            'firebase_settings',
            'json',
            body.locale,
            JSON.stringify(next),
          );
        }
      });

      return this.getPublicSettings(body.locale);
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) {
        throw error;
      }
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

  private toPublicResponse(
    locale: string,
    site: Record<string, string | null>,
    smtpRaw: Record<string, unknown> | null,
    firebaseRaw: Record<string, unknown> | null,
  ) {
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
  }

  private async upsertTranslatedSetting(
    manager: DataSource['manager'],
    key: string,
    type: string,
    locale: string,
    value: string | null,
  ) {
    let setting = await manager.findOne(SettingEntity, { where: { key } });
    if (!setting) {
      setting = await manager.save(SettingEntity, {
        key,
        type,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } else if (setting.type !== type) {
      setting.type = type;
      setting.updatedAt = new Date();
      await manager.save(SettingEntity, setting);
    } else {
      setting.updatedAt = new Date();
      await manager.save(SettingEntity, setting);
    }

    const existing = await manager.findOne(SettingTranslationEntity, {
      where: { settingId: setting.id, locale },
    });
    if (existing) {
      existing.value = value;
      existing.updatedAt = new Date();
      await manager.save(SettingTranslationEntity, existing);
    } else {
      await manager.save(SettingTranslationEntity, {
        settingId: setting.id,
        locale,
        value,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
  }

  private async loadJsonForUpdate(
    manager: DataSource['manager'],
    key: string,
    locale: string,
  ): Promise<Record<string, unknown> | null> {
    const row = await manager.findOne(SettingEntity, {
      where: { key },
      relations: { translations: true },
    });
    return this.parseJsonValue(row ?? undefined, locale);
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

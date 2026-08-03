import { BadRequestException } from '@nestjs/common';
import { GeneralSettingsService } from './general-settings.service';

describe('GeneralSettingsService secret redaction', () => {
  const service = Object.create(GeneralSettingsService.prototype) as GeneralSettingsService;

  it('refuses plaintext mail_password writes until Crypt parity exists', async () => {
    const languages = { findOne: jest.fn() };
    const source = { transaction: jest.fn() };
    const gated = new GeneralSettingsService(
      source as any,
      { find: jest.fn() } as any,
      {} as any,
      languages as any,
    );

    await expect(gated.update({
      locale: 'ar',
      smtp: {
        mail_host: 'smtp.example.test',
        mail_port: '587',
        mail_useremail: 'noreply@example.test',
        mail_encryption: 'tls',
        mail_password: 'plaintext-must-not-persist',
      },
    })).rejects.toBeInstanceOf(BadRequestException);
    await expect(gated.update({
      locale: 'ar',
      smtp: {
        mail_host: 'smtp.example.test',
        mail_port: '587',
        mail_useremail: 'noreply@example.test',
        mail_encryption: 'tls',
        mail_password: 'plaintext-must-not-persist',
      },
    })).rejects.toThrow(/Laravel Crypt parity/);
    expect(languages.findOne).not.toHaveBeenCalled();
    expect(source.transaction).not.toHaveBeenCalled();
  });

  it('never returns mail_password or api_key values', () => {
    const smtp = service.redactSecrets({
      mail_host: 'smtp.example.test',
      mail_port: '587',
      mail_useremail: 'noreply@example.test',
      mail_encryption: 'tls',
      mail_password: 'super-secret-password',
    });
    expect(smtp.publicFields).toEqual({
      mail_host: 'smtp.example.test',
      mail_port: '587',
      mail_useremail: 'noreply@example.test',
      mail_encryption: 'tls',
    });
    expect(smtp.publicFields).not.toHaveProperty('mail_password');
    expect(smtp.secretConfigured.mail_password).toBe(true);

    const firebase = service.redactSecrets({
      project_id: 'nest-e2e',
      sender_id: '999',
      app_id: '1:999:web:abc',
      api_key: 'AIza-do-not-leak',
    });
    expect(firebase.publicFields).toEqual({
      project_id: 'nest-e2e',
      sender_id: '999',
      app_id: '1:999:web:abc',
    });
    expect(firebase.publicFields).not.toHaveProperty('api_key');
    expect(firebase.secretConfigured.api_key).toBe(true);
  });

  it('reports secrets as not configured when empty', () => {
    const redacted = service.redactSecrets({
      mail_password: '',
      api_key: null,
    });
    expect(redacted.secretConfigured.mail_password).toBe(false);
    expect(redacted.secretConfigured.api_key).toBe(false);
  });
});

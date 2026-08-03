import { GeneralSettingsService } from './general-settings.service';

describe('GeneralSettingsService secret redaction', () => {
  const service = Object.create(GeneralSettingsService.prototype) as GeneralSettingsService;

  it('never returns mail_password or api_key values', () => {
    const redacted = service.redactSecrets({
      mail_host: 'smtp.example.com',
      mail_port: '587',
      mail_useremail: 'ops@example.com',
      mail_encryption: 'tls',
      mail_password: 'super-secret-password',
      api_key: 'AIza-secret',
      project_id: 'demo-project',
      sender_id: '123',
      app_id: '1:123:web:abc',
    });

    expect(redacted.publicFields).toEqual({
      mail_host: 'smtp.example.com',
      mail_port: '587',
      mail_useremail: 'ops@example.com',
      mail_encryption: 'tls',
      project_id: 'demo-project',
      sender_id: '123',
      app_id: '1:123:web:abc',
    });
    expect(JSON.stringify(redacted)).not.toContain('super-secret-password');
    expect(JSON.stringify(redacted)).not.toContain('AIza-secret');
    expect(redacted.secretConfigured.mail_password).toBe(true);
    expect(redacted.secretConfigured.api_key).toBe(true);
  });

  it('marks secrets unconfigured when empty', () => {
    const redacted = service.redactSecrets({
      mail_password: '',
      api_key: null,
      mail_host: 'localhost',
    });
    expect(redacted.secretConfigured.mail_password).toBe(false);
    expect(redacted.secretConfigured.api_key).toBe(false);
    expect(redacted.publicFields.mail_host).toBe('localhost');
  });
});

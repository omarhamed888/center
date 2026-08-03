import { LanguagesService } from './languages.service';
import type { LanguageEntity } from './entities/language.entity';

describe('LanguagesService helpers', () => {
  const service = Object.create(LanguagesService.prototype) as LanguagesService;

  it('maps language with preferred translation locale', () => {
    const row = {
      id: '7',
      code: 'de',
      image: 'languages/de.png',
      rtl: false,
      active: true,
      isDefault: false,
      translations: [
        { locale: 'ar', name: 'ألمانية' },
        { locale: 'en', name: 'German' },
      ],
    } as LanguageEntity;

    const map = (service as unknown as {
      map: (row: LanguageEntity, preferredLocale?: string) => Record<string, unknown>;
    }).map.bind(service);

    expect(map(row, 'en')).toEqual({
      id: '7',
      code: 'de',
      name: 'German',
      image: 'languages/de.png',
      rtl: false,
      active: true,
      default: false,
      locale: 'en',
    });
  });

  it('falls back to first translation when preferred missing', () => {
    const row = {
      id: '1',
      code: 'ar',
      image: null,
      rtl: true,
      active: true,
      isDefault: true,
      translations: [{ locale: 'ar', name: 'العربية' }],
    } as LanguageEntity;

    const map = (service as unknown as {
      map: (row: LanguageEntity, preferredLocale?: string) => Record<string, unknown>;
    }).map.bind(service);

    expect(map(row, 'en').name).toBe('العربية');
    expect(map(row, 'en').default).toBe(true);
    expect(map(row, 'en').rtl).toBe(true);
  });
});

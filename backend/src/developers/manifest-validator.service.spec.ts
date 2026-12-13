import { ManifestValidatorService } from './manifest-validator.service';

describe('ManifestValidatorService', () => {
  it('normalizes legacy broken monjez icon path cleanly', async () => {
    const svc = new ManifestValidatorService();
    const res = await svc.resolveAppIconUrl('/app-icons/monjez.svg');
    expect(res).toBeNull();
  });

  it('keeps direct image URLs and Supabase public asset URLs intact', async () => {
    const svc = new ManifestValidatorService();
    const direct = await svc.resolveAppIconUrl('https://cdn.example.com/icons/app-512.png');
    expect(direct).toBe('https://cdn.example.com/icons/app-512.png');

    const storage = await svc.resolveAppIconUrl(
      'https://xyz.supabase.co/storage/v1/object/public/pwa-assets/icons/u1/1.png',
    );
    expect(storage).toBe('https://xyz.supabase.co/storage/v1/object/public/pwa-assets/icons/u1/1.png');
  });
});

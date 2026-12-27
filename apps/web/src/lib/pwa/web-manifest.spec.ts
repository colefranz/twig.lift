import { describe, expect, it } from 'vitest';
import { buildWebManifest } from './web-manifest';

describe('buildWebManifest', () => {
  it('builds a root-scoped standalone manifest with twig.lift branding', () => {
    expect(buildWebManifest('')).toMatchObject({
      name: 'twig.lift',
      short_name: 'twig.lift',
      description:
        'A local-first, browser-only lifting tracker backed by IndexedDB',
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#111011',
      theme_color: '#111011',
    });
    expect(buildWebManifest('').icons).toEqual([
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icons/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
    ]);
  });

  it('prefixes identity, scope, and icons with the base path', () => {
    const manifest = buildWebManifest('/sample');

    expect(manifest.id).toBe('/sample/');
    expect(manifest.start_url).toBe('/sample/');
    expect(manifest.scope).toBe('/sample/');
    expect(manifest.icons?.map((icon) => icon.src)).toEqual([
      '/sample/icons/icon-192.png',
      '/sample/icons/icon-512.png',
      '/sample/icons/icon-maskable-512.png',
      '/sample/icons/apple-touch-icon.png',
    ]);
  });
});

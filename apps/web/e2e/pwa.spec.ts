import { expect, test } from '@playwright/test';
import { openStarted } from './support';

test.use({ serviceWorkers: 'allow' });

test('links the base-path manifest and serves its icons', async ({
  page,
  request,
}) => {
  await page.goto('./');

  const manifestLink = page.locator('link[rel="manifest"]');
  await expect(manifestLink).toHaveCount(1);

  const href = await manifestLink.getAttribute('href');
  const pageUrl = new URL(page.url());
  expect(href).toBe(`${pageUrl.pathname}manifest.webmanifest`);

  const manifestResponse = await request.get(new URL(href!, pageUrl).href);
  expect(manifestResponse.status()).toBe(200);
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe('twig.lift');
  expect(manifest.start_url).toBe(pageUrl.pathname);
  expect(manifest.scope).toBe(pageUrl.pathname);

  const iconSources = manifest.icons.map(
    (icon: { src: string }) => icon.src,
  ) as string[];
  expect(iconSources).toEqual([
    `${pageUrl.pathname}icons/icon-192.png`,
    `${pageUrl.pathname}icons/icon-512.png`,
    `${pageUrl.pathname}icons/icon-maskable-512.png`,
    `${pageUrl.pathname}icons/apple-touch-icon.png`,
  ]);

  for (const src of iconSources) {
    const iconResponse = await request.get(new URL(src, pageUrl).href);
    expect(iconResponse.status()).toBe(200);
    expect(iconResponse.headers()['content-type']).toContain('image/png');
  }
});

test('serves the app offline after the service worker precaches the export', async ({
  context,
  page,
}) => {
  await openStarted(page);
  const heading = page.getByRole('heading', {
    name: 'Workouts',
    level: 1,
  });
  await expect(heading).toBeVisible();

  await expect
    .poll(() =>
      page.evaluate(async () =>
        Boolean(await navigator.serviceWorker.getRegistration()),
      ),
    )
    .toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const keys = await caches.keys();
        const key = keys.find((name) => name.startsWith('twig-lift-'));
        if (!key) return false;
        const cache = await caches.open(key);
        return Boolean(await cache.match(new URL('../', location.href).href));
      }),
    )
    .toBe(true);

  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.scope;
  });
  expect(scope).toBe(new URL('../', page.url()).href);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(heading).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

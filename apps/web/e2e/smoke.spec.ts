import { expect, test } from '@playwright/test';
import { openStarted } from './support';

test('renders the Workouts heading and active Home tab', async ({ page }) => {
  await openStarted(page);

  const heading = page.getByRole('heading', {
    name: 'Workouts',
    level: 1,
  });

  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS('font-weight', '600');
  await expect(page.getByRole('tab', { name: 'Home' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

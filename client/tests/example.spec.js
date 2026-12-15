
import { test, expect } from '@playwright/test';

test('Brewly homepage should load successfully', async ({ page }) => {

  // Open Brewly website
  await page.goto('http://localhost:3000/');

  // Verify homepage title
  await expect(page).toHaveTitle(/Brewly/i);

});

test('Brewly homepage should display main heading', async ({ page }) => {
  await page.goto('http://localhost:3000/');

  // Check that main heading is visible
  await expect(page.locator('h1')).toBeVisible();
});

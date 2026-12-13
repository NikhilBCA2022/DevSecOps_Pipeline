const { test, expect } = require('@playwright/test');
const { uniqueUser, register, addToCart, payWith } = require('./helpers');

test('declined card: error shown, no order confirmation, cart kept for retry', async ({ page }) => {
  await register(page, uniqueUser());
  await addToCart(page, 'Keyboard', 'Mechanical Keyboard');
  await payWith(page, '4000000000000002');

  await expect(page.getByRole('alert')).toContainText('Card declined');
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toHaveCount(0);

  // Retrying with a good card succeeds with the same cart
  await page.getByLabel('Card number').fill('4242424242424242');
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
});

test('insufficient funds card is reported as such', async ({ page }) => {
  await register(page, uniqueUser());
  await addToCart(page, 'Yoga', 'Yoga Mat');
  await payWith(page, '4000000000009995');
  await expect(page.getByRole('alert')).toContainText('Insufficient funds');
});

test('out-of-stock products cannot be added to the cart', async ({ page }) => {
  await register(page, uniqueUser());
  await page.getByLabel('Search').fill('Out Of Stock');
  await page.getByRole('button', { name: 'Search' }).click();
  const card = page.locator('article', { hasText: 'Out Of Stock Sample' });
  await expect(card).toContainText('Out of stock');
  await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});

test('protected pages redirect anonymous visitors to the login page', async ({ page }) => {
  await page.goto('/cart');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login$/);
});

test('login with a wrong password shows an error', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('nobody@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Wrong123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
});

test('customers cannot open the admin page', async ({ page }) => {
  await register(page, uniqueUser());
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
});

const { test, expect } = require('@playwright/test');
const { uniqueUser, register, login, addToCart, payWith } = require('./helpers');

test('complete customer journey: register, login, browse, add to cart, checkout, mock payment, confirmation', async ({ page }) => {
  const user = uniqueUser();

  // 1. Registration
  await register(page, user);
  await expect(page.getByText(user.name)).toBeVisible();

  // 2. Login (log out first so the login form is really exercised)
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
  await login(page, user);

  // 3. Browse products and 4. add to cart
  await expect(page.locator('article').first()).toBeVisible();
  await addToCart(page, 'Mouse', 'Wireless Mouse');

  // 5. Checkout and 6. mock payment with the success card
  await payWith(page, '4242424242424242');

  // 7. Order confirmation
  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
  await expect(page.locator('strong', { hasText: 'PAID' })).toBeVisible();
  await expect(page.getByText('Wireless Mouse')).toBeVisible();
  await expect(page.getByText('CARD ****4242')).toBeVisible();

  // The order appears in history and the cart is empty afterwards
  await page.getByRole('link', { name: 'Orders' }).click();
  await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'PAID' })).toBeVisible();
  await page.getByRole('link', { name: /^Cart/ }).click();
  await expect(page.getByText('Your cart is empty.')).toBeVisible();
});

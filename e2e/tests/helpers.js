const { expect } = require('@playwright/test');

const PASSWORD = 'Passw0rd!e2e';

function uniqueUser() {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  return { name: 'E2E Customer', email: `e2e.${stamp}@example.com`, password: PASSWORD };
}

async function register(page, user) {
  await page.goto('/register');
  await page.getByLabel('Name').fill(user.name);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Register' }).click();
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();
}

async function login(page, user) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();
}

async function addToCart(page, searchText, productName) {
  await page.getByLabel('Search').fill(searchText);
  await page.getByRole('button', { name: 'Search' }).click();
  const card = page.locator('article', { hasText: productName });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('status')).toContainText(`${productName} added to your cart.`);
}

async function payWith(page, cardNumber) {
  await page.getByRole('link', { name: /^Cart/ }).click();
  await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible();
  await page.getByRole('button', { name: 'Proceed to checkout' }).click();
  await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await page.getByLabel('Name on card').fill('E2E Customer');
  await page.getByLabel('Card number').fill(cardNumber);
  await page.getByLabel('Expiry (MM/YY)').fill('12/39');
  await page.getByLabel('CVV').fill('123');
  await page.getByRole('button', { name: 'Pay now' }).click();
}

module.exports = { uniqueUser, register, login, addToCart, payWith };

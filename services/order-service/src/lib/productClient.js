const config = require('../config');
const { HttpError } = require('../middleware/errors');

// HTTP client for the Product Service's internal API.
async function post(path, body) {
  let res;
  try {
    res = await fetch(`${config.productServiceUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-internal-api-key': config.internalApiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    throw new HttpError(503, 'Product service is unavailable. Please try again shortly.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const status = res.status === 409 ? 409 : 502;
    throw new HttpError(status, (json.error && json.error.message) || 'Product service error', json.error && json.error.details);
  }
  return json;
}

async function getProducts(ids) {
  const json = await post('/internal/products/batch', { ids });
  return json.data;
}

async function reserveStock(items) {
  await post('/internal/stock/reserve', { items });
}

async function releaseStock(items) {
  await post('/internal/stock/release', { items });
}

module.exports = { getProducts, reserveStock, releaseStock };

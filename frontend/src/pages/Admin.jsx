import { useCallback, useEffect, useState } from 'react';
import { api, errorText, formatPrice } from '../api.js';

const BLANK = { sku: '', name: '', category: '', description: '', price: '', stock: '0' };
const toCents = (rupees) => Math.round(parseFloat(rupees) * 100);

export default function Admin() {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [edit, setEdit] = useState(null); // { id, price, stock }
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, o] = await Promise.all([api('/api/products?limit=50'), api('/api/admin/orders')]);
      setProducts(p.data);
      setOrders(o.data);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (fn, done) => {
    try {
      setError('');
      await fn();
      setNotice(done);
      await load();
    } catch (e) {
      setError(errorText(e));
      setNotice('');
    }
  };

  const create = (e) => {
    e.preventDefault();
    act(async () => {
      await api('/api/products', {
        method: 'POST',
        body: { sku: form.sku, name: form.name, category: form.category, description: form.description, priceCents: toCents(form.price), stock: Number(form.stock) },
      });
      setForm(BLANK);
    }, 'Product created.');
  };

  const save = () =>
    act(async () => {
      await api(`/api/products/${edit.id}`, { method: 'PUT', body: { priceCents: toCents(edit.price), stock: Number(edit.stock) } });
      setEdit(null);
    }, 'Product updated.');

  const field = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  return (
    <section>
      <h1>Admin</h1>
      {notice && <p role="status" className="notice">{notice}</p>}
      {error && <p role="alert" className="error">{error}</p>}

      <h2>Add a product</h2>
      <form className="form grid-form" onSubmit={create}>
        <label htmlFor="sku">SKU</label>
        <input id="sku" required value={form.sku} onChange={field('sku')} />
        <label htmlFor="pname">Name</label>
        <input id="pname" required value={form.name} onChange={field('name')} />
        <label htmlFor="pcategory">Category</label>
        <input id="pcategory" required value={form.category} onChange={field('category')} />
        <label htmlFor="pdesc">Description</label>
        <input id="pdesc" value={form.description} onChange={field('description')} />
        <label htmlFor="pprice">Price (₹)</label>
        <input id="pprice" type="number" min="0.01" step="0.01" required value={form.price} onChange={field('price')} />
        <label htmlFor="pstock">Stock</label>
        <input id="pstock" type="number" min="0" step="1" required value={form.stock} onChange={field('stock')} />
        <button type="submit">Add product</button>
      </form>

      <h2>Products</h2>
      <table className="table">
        <thead><tr><th>SKU</th><th>Name</th><th>Price (₹)</th><th>Stock</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id}>
              <td>{p.sku}</td>
              <td>{p.name}</td>
              {edit && edit.id === p.id ? (
                <>
                  <td><input aria-label={`Price for ${p.name}`} type="number" min="0.01" step="0.01" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></td>
                  <td><input aria-label={`Stock for ${p.name}`} type="number" min="0" step="1" value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} /></td>
                  <td>
                    <button type="button" onClick={save}>Save</button>{' '}
                    <button type="button" className="linklike" onClick={() => setEdit(null)}>Cancel</button>
                  </td>
                </>
              ) : (
                <>
                  <td>{formatPrice(p.priceCents)}</td>
                  <td>{p.stock}</td>
                  <td>
                    <button type="button" className="linklike" onClick={() => setEdit({ id: p.id, price: String(p.priceCents / 100), stock: String(p.stock) })}>Edit</button>{' '}
                    <button type="button" className="linklike" onClick={() => act(() => api(`/api/products/${p.id}`, { method: 'DELETE' }), 'Product deactivated.')}>Deactivate</button>
                  </td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <h2>All orders</h2>
      {orders.length === 0 ? <p className="status">No orders yet.</p> : (
        <table className="table">
          <thead><tr><th>Placed</th><th>Order</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td>{new Date(o.createdAt).toLocaleString('en-IN')}</td>
                <td><code>{o.id.slice(0, 8)}</code></td>
                <td><code>{o.userId.slice(0, 8)}</code></td>
                <td>{o.status}</td>
                <td>{formatPrice(o.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

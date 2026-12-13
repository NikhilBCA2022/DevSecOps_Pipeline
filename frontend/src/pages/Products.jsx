import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, formatPrice } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useCart } from '../cart.jsx';

export default function Products() {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const page = Number(params.get('page') || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api('/api/products/categories').then((d) => setCategories(d.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const q = new URLSearchParams({ page: String(page), limit: '12' });
    if (search) q.set('search', search);
    if (category) q.set('category', category);
    api(`/api/products?${q}`)
      .then((d) => { setData(d); setError(''); })
      .catch((e) => setError(e.message));
  }, [search, category, page]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '1', ...changes }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  const onAdd = async (product) => {
    if (!user) {
      navigate('/login', { state: { from: '/' } });
      return;
    }
    try {
      await addItem(product.id, 1);
      setNotice(`${product.name} added to your cart.`);
      setError('');
    } catch (e) {
      setError(e.message);
      setNotice('');
    }
  };

  return (
    <section>
      <h1>Products</h1>
      <form
        className="filters"
        role="search"
        onSubmit={(e) => { e.preventDefault(); update({ search: searchInput.trim() }); }}
      >
        <label htmlFor="search">Search</label>
        <input id="search" type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Name or description" />
        <label htmlFor="category">Category</label>
        <select id="category" value={category} onChange={(e) => update({ category: e.target.value })}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button type="submit">Search</button>
      </form>

      {notice && <p role="status" className="notice">{notice} <Link to="/cart">View cart</Link></p>}
      {error && <p role="alert" className="error">{error}</p>}
      {!data && !error && <p className="status">Loading products…</p>}
      {data && data.data.length === 0 && <p className="status">No products match your search. Clear the filters to see everything.</p>}

      {data && (
        <div className="grid">
          {data.data.map((p) => (
            <article className="card" key={p.id}>
              <p className="muted">{p.category}</p>
              <h3><Link to={`/products/${p.id}`}>{p.name}</Link></h3>
              <p className="price">{formatPrice(p.priceCents)}</p>
              <p className={p.stock === 0 ? 'error' : 'muted'}>
                {p.stock === 0 ? 'Out of stock' : p.stock <= 5 ? `Only ${p.stock} left` : 'In stock'}
              </p>
              <button type="button" disabled={p.stock === 0} onClick={() => onAdd(p)}>Add to cart</button>
            </article>
          ))}
        </div>
      )}

      {data && data.pagination.totalPages > 1 && (
        <div className="pager">
          <button type="button" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>Previous</button>
          <span>Page {data.pagination.page} of {data.pagination.totalPages}</span>
          <button type="button" disabled={page >= data.pagination.totalPages} onClick={() => update({ page: String(page + 1) })}>Next</button>
        </div>
      )}
    </section>
  );
}

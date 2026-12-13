import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, formatPrice } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useCart } from '../cart.jsx';

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api(`/api/products/${id}`).then((d) => setProduct(d.product)).catch((e) => setError(e.message));
  }, [id]);

  const onAdd = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/products/${id}` } });
      return;
    }
    try {
      await addItem(product.id, quantity);
      setNotice(`${quantity} × ${product.name} added to your cart.`);
      setError('');
    } catch (e) {
      setError(e.message);
      setNotice('');
    }
  };

  if (error && !product) return <p role="alert" className="error">{error} <Link to="/">Back to products</Link></p>;
  if (!product) return <p className="status">Loading…</p>;

  return (
    <section className="detail">
      <p><Link to="/">← All products</Link></p>
      <p className="muted">{product.category}</p>
      <h1>{product.name}</h1>
      <p className="price">{formatPrice(product.priceCents)}</p>
      <p>{product.description}</p>
      <p className={product.stock === 0 ? 'error' : 'muted'}>{product.stock === 0 ? 'Out of stock' : `${product.stock} in stock`}</p>
      {product.stock > 0 && (
        <div className="row">
          <label htmlFor="qty">Quantity</label>
          <select id="qty" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
            {Array.from({ length: Math.min(10, product.stock) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <button type="button" onClick={onAdd}>Add to cart</button>
        </div>
      )}
      {notice && <p role="status" className="notice">{notice} <Link to="/cart">View cart</Link></p>}
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  );
}

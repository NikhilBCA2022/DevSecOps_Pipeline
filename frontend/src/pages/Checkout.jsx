import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, errorText, formatPrice } from '../api.js';
import { useCart } from '../cart.jsx';

export default function Checkout() {
  const { cart, refresh } = useCart();
  const navigate = useNavigate();
  const [form, setForm] = useState({ cardholderName: '', cardNumber: '', expiry: '', cvv: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { order } = await api('/api/orders/checkout', { method: 'POST', body: form });
      await refresh();
      navigate(`/orders/${order.id}`, { replace: true });
    } catch (err) {
      setError(errorText(err));
      await refresh();
      setBusy(false);
    }
  };

  if (cart.items.length === 0 && !busy) {
    return (
      <section>
        <h1>Checkout</h1>
        <p className="status">Your cart is empty. <Link to="/">Browse products</Link></p>
      </section>
    );
  }

  return (
    <section className="checkout">
      <h1>Checkout</h1>
      <div className="two-col">
        <div>
          <h2>Order summary</h2>
          <ul className="plain">
            {cart.items.map((i) => (
              <li key={i.productId}>{i.quantity} × {i.name} <span className="right">{formatPrice(i.lineTotalCents)}</span></li>
            ))}
          </ul>
          <p className="total">Total <strong>{formatPrice(cart.totalCents)}</strong></p>
        </div>
        <form onSubmit={submit} className="form">
          <h2>Payment</h2>
          <p className="muted">This is a demo. No real payment is taken. 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 is declined, 4000 0000 0000 9995 has insufficient funds.</p>
          <label htmlFor="cardholderName">Name on card</label>
          <input id="cardholderName" type="text" autoComplete="cc-name" required value={form.cardholderName} onChange={set('cardholderName')} />
          <label htmlFor="cardNumber">Card number</label>
          <input id="cardNumber" type="text" inputMode="numeric" autoComplete="cc-number" required value={form.cardNumber} onChange={set('cardNumber')} />
          <label htmlFor="expiry">Expiry (MM/YY)</label>
          <input id="expiry" type="text" autoComplete="cc-exp" placeholder="MM/YY" required value={form.expiry} onChange={set('expiry')} />
          <label htmlFor="cvv">CVV</label>
          <input id="cvv" type="password" inputMode="numeric" autoComplete="cc-csc" required value={form.cvv} onChange={set('cvv')} />
          {error && <p role="alert" className="error">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? 'Processing…' : 'Pay now'}</button>
        </form>
      </div>
    </section>
  );
}

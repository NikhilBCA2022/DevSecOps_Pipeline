import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatPrice } from '../api.js';
import { useCart } from '../cart.jsx';

export default function Cart() {
  const { cart, setQuantity, removeItem } = useCart();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const run = async (fn) => {
    try {
      setError('');
      await fn();
    } catch (e) {
      setError(e.message);
    }
  };

  if (cart.items.length === 0) {
    return (
      <section>
        <h1>Your cart</h1>
        <p className="status">Your cart is empty. <Link to="/">Browse products</Link></p>
      </section>
    );
  }

  const blocked = cart.items.some((i) => i.unavailable || i.quantity > i.stock);

  return (
    <section>
      <h1>Your cart</h1>
      {error && <p role="alert" className="error">{error}</p>}
      <table className="table">
        <thead>
          <tr><th>Product</th><th>Price</th><th>Quantity</th><th>Subtotal</th><th><span className="sr-only">Actions</span></th></tr>
        </thead>
        <tbody>
          {cart.items.map((i) => (
            <tr key={i.productId}>
              <td>
                {i.name}
                {i.unavailable && <span className="error"> No longer available. Remove it to continue.</span>}
                {!i.unavailable && i.quantity > i.stock && <span className="error"> Only {i.stock} in stock. Lower the quantity.</span>}
              </td>
              <td>{formatPrice(i.unitPriceCents)}</td>
              <td>
                <select
                  aria-label={`Quantity for ${i.name}`}
                  value={i.quantity}
                  disabled={i.unavailable}
                  onChange={(e) => run(() => setQuantity(i.productId, Number(e.target.value)))}
                >
                  {Array.from({ length: 10 }, (_, n) => n + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </td>
              <td>{formatPrice(i.lineTotalCents)}</td>
              <td><button type="button" className="linklike" onClick={() => run(() => removeItem(i.productId))}>Remove</button></td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th colSpan="3" scope="row">Total</th><td colSpan="2"><strong>{formatPrice(cart.totalCents)}</strong></td></tr>
        </tfoot>
      </table>
      <button type="button" disabled={blocked} onClick={() => navigate('/checkout')}>Proceed to checkout</button>
    </section>
  );
}

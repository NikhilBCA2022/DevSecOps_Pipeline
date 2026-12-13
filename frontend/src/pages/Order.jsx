import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatPrice } from '../api.js';

const HEADINGS = {
  PAID: 'Order confirmed',
  PENDING: 'Order pending',
  PAYMENT_FAILED: 'Payment failed',
  CANCELLED: 'Order cancelled',
};

export default function Order() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    api(`/api/orders/${id}`).then((d) => setOrder(d.order)).catch((e) => setError(e.message));
  }, [id]);

  const cancel = async () => {
    try {
      const d = await api(`/api/orders/${id}/cancel`, { method: 'POST' });
      setOrder(d.order);
      setError('');
    } catch (e) {
      setError(e.message);
    }
    setConfirming(false);
  };

  if (error && !order) return <p role="alert" className="error">{error} <Link to="/orders">Back to orders</Link></p>;
  if (!order) return <p className="status">Loading…</p>;

  const payment = order.payments && order.payments[order.payments.length - 1];
  const cancellable = order.status === 'PAID' || order.status === 'PENDING';

  return (
    <section>
      <h1>{HEADINGS[order.status] || 'Order'}</h1>
      <p>Order number: <code>{order.id}</code></p>
      <p>Status: <strong>{order.status}</strong></p>
      <table className="table">
        <thead><tr><th>Product</th><th>Price</th><th>Quantity</th><th>Subtotal</th></tr></thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id}>
              <td>{i.productName}</td>
              <td>{formatPrice(i.unitPriceCents)}</td>
              <td>{i.quantity}</td>
              <td>{formatPrice(i.unitPriceCents * i.quantity)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><th colSpan="3" scope="row">Total</th><td><strong>{formatPrice(order.totalCents)}</strong></td></tr></tfoot>
      </table>
      {payment && <p className="muted">Payment: {payment.method}, {payment.status.toLowerCase()} (ref {payment.reference})</p>}
      {error && <p role="alert" className="error">{error}</p>}
      {cancellable && !confirming && <button type="button" className="secondary" onClick={() => setConfirming(true)}>Cancel order</button>}
      {cancellable && confirming && (
        <div className="row">
          <span>Cancel this order and return the items to stock?</span>
          <button type="button" onClick={cancel}>Yes, cancel order</button>
          <button type="button" className="secondary" onClick={() => setConfirming(false)}>Keep order</button>
        </div>
      )}
      <p><Link to="/orders">All orders</Link> · <Link to="/">Continue shopping</Link></p>
    </section>
  );
}

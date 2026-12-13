import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatPrice } from '../api.js';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/orders').then((d) => setOrders(d.data)).catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="error">{error}</p>;
  if (!orders) return <p className="status">Loading…</p>;
  if (orders.length === 0) return <section><h1>Your orders</h1><p className="status">No orders yet. <Link to="/">Start shopping</Link></p></section>;

  return (
    <section>
      <h1>Your orders</h1>
      <table className="table">
        <thead><tr><th>Placed</th><th>Order</th><th>Status</th><th>Total</th><th><span className="sr-only">Details</span></th></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td>{new Date(o.createdAt).toLocaleString('en-IN')}</td>
              <td><code>{o.id.slice(0, 8)}</code></td>
              <td>{o.status}</td>
              <td>{formatPrice(o.totalCents)}</td>
              <td><Link to={`/orders/${o.id}`}>View</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

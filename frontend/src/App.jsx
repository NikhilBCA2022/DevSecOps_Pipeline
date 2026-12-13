import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import { useCart } from './cart.jsx';
import Products from './pages/Products.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Order from './pages/Order.jsx';
import Orders from './pages/Orders.jsx';
import Admin from './pages/Admin.jsx';

function Protected({ children, role }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="status">Loading…</p>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}

function Navbar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  return (
    <header className="nav">
      <div className="nav-inner">
        <Link to="/" className="brand">ShopSphere</Link>
        <nav aria-label="Main">
          <NavLink to="/" end>Products</NavLink>
          {user && <NavLink to="/orders">Orders</NavLink>}
          {user && user.role === 'ADMIN' && <NavLink to="/admin">Admin</NavLink>}
          {user && (
            <NavLink to="/cart">
              Cart{cart.itemCount > 0 && <span className="badge">{cart.itemCount}</span>}
            </NavLink>
          )}
        </nav>
        <div className="nav-user">
          {user ? (
            <>
              <span>{user.name}</span>
              <button type="button" className="linklike" onClick={logout}>Log out</button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="page">
        <Routes>
          <Route path="/" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/cart" element={<Protected><Cart /></Protected>} />
          <Route path="/checkout" element={<Protected><Checkout /></Protected>} />
          <Route path="/orders" element={<Protected><Orders /></Protected>} />
          <Route path="/orders/:id" element={<Protected><Order /></Protected>} />
          <Route path="/admin" element={<Protected role="ADMIN"><Admin /></Protected>} />
          <Route path="*" element={<p className="status">Page not found. <Link to="/">Back to products</Link></p>} />
        </Routes>
      </main>
    </>
  );
}

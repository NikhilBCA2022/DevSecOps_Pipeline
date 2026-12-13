import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';

const CartContext = createContext(null);
const EMPTY = { items: [], totalCents: 0, itemCount: 0 };

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(EMPTY);

  const refresh = useCallback(async () => {
    if (!user) {
      setCart(EMPTY);
      return;
    }
    try {
      setCart(await api('/api/cart'));
    } catch {
      /* keep the previous cart on a transient error */
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addItem = async (productId, quantity = 1) =>
    setCart(await api('/api/cart/items', { method: 'POST', body: { productId, quantity } }));
  const setQuantity = async (productId, quantity) =>
    setCart(await api(`/api/cart/items/${productId}`, { method: 'PATCH', body: { quantity } }));
  const removeItem = async (productId) => setCart(await api(`/api/cart/items/${productId}`, { method: 'DELETE' }));

  return <CartContext.Provider value={{ cart, refresh, addItem, setQuantity, removeItem }}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);

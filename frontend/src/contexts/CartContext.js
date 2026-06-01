import { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const CartCtx = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], restaurant: null, subtotal: 0 });
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setCart({ items: [], restaurant: null, subtotal: 0 });
      return;
    }
    try {
      setLoading(true);
      const { data } = await api.get("/cart");
      setCart(data);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  const addItem = async (food_item_id, quantity = 1) => {
    if (!user) { toast.error("Please login to add items"); return false; }
    await api.post("/cart/add", { food_item_id, quantity });
    await refresh();
    toast.success("Added to cart");
    return true;
  };

  const updateItem = async (food_item_id, quantity) => {
    await api.post("/cart/update", { food_item_id, quantity });
    await refresh();
  };

  const clear = async () => {
    await api.delete("/cart");
    await refresh();
  };

  const itemCount = cart.items.reduce((s, it) => s + it.quantity, 0);

  return (
    <CartCtx.Provider value={{ cart, loading, addItem, updateItem, clear, refresh, itemCount }}>
      {children}
    </CartCtx.Provider>
  );
}

export const useCart = () => useContext(CartCtx);

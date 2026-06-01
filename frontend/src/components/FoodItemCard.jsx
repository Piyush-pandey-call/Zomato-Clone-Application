import { useState } from "react";
import { Plus, Minus, Flame } from "lucide-react";
import VegIndicator from "@/components/VegIndicator";
import { useCart } from "@/contexts/CartContext";
import { rupee } from "@/lib/api";

export default function FoodItemCard({ item }) {
  const { cart, addItem, updateItem } = useCart();
  const inCart = cart.items.find((i) => i.food_item_id === item.id);
  const [busy, setBusy] = useState(false);

  const handleAdd = async () => {
    setBusy(true);
    await addItem(item.id, 1);
    setBusy(false);
  };

  const inc = async () => { await updateItem(item.id, (inCart?.quantity || 0) + 1); };
  const dec = async () => { await updateItem(item.id, Math.max(0, (inCart?.quantity || 1) - 1)); };

  return (
    <div data-testid={`food-item-${item.id}`} className="flex gap-4 p-4 sm:p-5 rounded-2xl border border-border bg-card hover:border-[#E23744]/30 transition">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <VegIndicator isVeg={item.is_veg} />
          {item.spicy_level > 0 && <Flame className="w-3.5 h-3.5 text-orange-500" />}
        </div>
        <h4 className="font-heading font-semibold text-base sm:text-lg">{item.name}</h4>
        <div className="text-sm font-semibold mt-1">{rupee(item.price)}</div>
        {item.description && (
          <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{item.description}</p>
        )}
      </div>
      <div className="relative flex-shrink-0 w-24 sm:w-32">
        {item.image ? (
          <img src={item.image} alt={item.name} className="w-full h-24 sm:h-28 object-cover rounded-xl" loading="lazy" />
        ) : (
          <div className="w-full h-24 sm:h-28 rounded-xl bg-secondary" />
        )}
        <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
          {inCart ? (
            <div className="flex items-center gap-2 bg-white text-[#E23744] border-2 border-[#E23744] rounded-lg px-1 py-1 shadow-md">
              <button data-testid={`dec-${item.id}`} onClick={dec} className="w-6 h-6 grid place-items-center hover:bg-[#E23744]/10 rounded">
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-bold text-sm min-w-[16px] text-center">{inCart.quantity}</span>
              <button data-testid={`inc-${item.id}`} onClick={inc} className="w-6 h-6 grid place-items-center hover:bg-[#E23744]/10 rounded">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              data-testid={`add-food-${item.id}`}
              disabled={busy || !item.available}
              onClick={handleAdd}
              className="px-5 py-2 bg-white text-[#E23744] border-2 border-[#E23744] hover:bg-[#E23744] hover:text-white transition rounded-lg font-bold text-sm shadow-md disabled:opacity-50"
            >
              {item.available ? "ADD" : "N/A"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

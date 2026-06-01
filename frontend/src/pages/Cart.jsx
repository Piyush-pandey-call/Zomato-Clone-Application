import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Plus, Minus, Trash2, ArrowRight } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { rupee } from "@/lib/api";
import VegIndicator from "@/components/VegIndicator";
import { Button } from "@/components/ui/button";

export default function Cart() {
  const { cart, updateItem, clear, itemCount } = useCart();
  const navigate = useNavigate();

  const taxes = +(cart.subtotal * 0.05).toFixed(2);
  const deliveryFee = cart.items.length > 0 ? 40 : 0;
  const total = +(cart.subtotal + taxes + deliveryFee).toFixed(2);

  if (itemCount === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="w-20 h-20 rounded-full bg-secondary mx-auto grid place-items-center mb-6">
          <ShoppingBag className="w-8 h-8 text-muted-foreground" />
        </div>
        <h2 className="font-heading text-2xl font-semibold">Your cart is empty</h2>
        <p className="text-muted-foreground mt-2">Discover delicious meals near you.</p>
        <Button asChild className="mt-6 bg-[#E23744] hover:bg-[#C92A36]" data-testid="browse-restaurants-btn">
          <Link to="/restaurants">Browse restaurants</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold">Your cart</h1>
          <button onClick={clear} data-testid="clear-cart-btn" className="text-sm text-muted-foreground hover:text-[#E23744] flex items-center gap-1">
            <Trash2 className="w-4 h-4" /> Clear
          </button>
        </div>
        {cart.restaurant && (
          <Link
            to={`/restaurants/${cart.restaurant.id}`}
            data-testid="cart-restaurant-link"
            className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card"
          >
            {cart.restaurant.logo && (
              <img src={cart.restaurant.logo} alt={cart.restaurant.name} className="w-12 h-12 rounded-lg object-cover" />
            )}
            <div>
              <div className="font-heading font-semibold">{cart.restaurant.name}</div>
              <div className="text-sm text-muted-foreground">{cart.restaurant.cuisines?.join(" • ")}</div>
            </div>
          </Link>
        )}
        <div className="bg-card border border-border rounded-2xl divide-y divide-border">
          {cart.items.map((it) => (
            <div key={it.food_item_id} data-testid={`cart-row-${it.food_item_id}`} className="flex items-center gap-4 p-4">
              <VegIndicator isVeg={it.food.is_veg} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{it.food.name}</div>
                <div className="text-sm text-muted-foreground">{rupee(it.food.price)}</div>
              </div>
              <div className="flex items-center gap-2 border border-[#E23744] rounded-lg overflow-hidden text-[#E23744]">
                <button data-testid={`cart-dec-${it.food_item_id}`} onClick={() => updateItem(it.food_item_id, it.quantity - 1)} className="w-8 h-8 grid place-items-center hover:bg-[#E23744]/10">
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-semibold min-w-[20px] text-center">{it.quantity}</span>
                <button data-testid={`cart-inc-${it.food_item_id}`} onClick={() => updateItem(it.food_item_id, it.quantity + 1)} className="w-8 h-8 grid place-items-center hover:bg-[#E23744]/10">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="font-semibold min-w-[70px] text-right">{rupee(it.food.price * it.quantity)}</div>
            </div>
          ))}
        </div>
      </div>

      <aside className="bg-card border border-border rounded-2xl p-5 h-fit sticky top-20">
        <h3 className="font-heading text-lg font-semibold">Bill details</h3>
        <div className="mt-4 space-y-2 text-sm">
          <Row label="Item total" value={rupee(cart.subtotal)} />
          <Row label="Delivery fee" value={rupee(deliveryFee)} />
          <Row label="Taxes (5%)" value={rupee(taxes)} />
          <div className="border-t border-dashed border-border pt-2 flex items-center justify-between font-heading font-semibold">
            <span>To pay</span>
            <span data-testid="cart-total">{rupee(total)}</span>
          </div>
        </div>
        <Button
          data-testid="proceed-to-checkout-btn"
          onClick={() => navigate("/checkout")}
          className="w-full mt-5 bg-[#E23744] hover:bg-[#C92A36]"
        >
          Proceed to checkout <ArrowRight className="w-4 h-4 ml-1" />
        </Button>
      </aside>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between text-muted-foreground">
      <span>{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}

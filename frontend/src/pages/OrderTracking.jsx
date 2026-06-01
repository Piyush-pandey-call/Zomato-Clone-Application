import { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Clock, ChefHat, Package, Bike, Star, Radio } from "lucide-react";
import api, { rupee, formatErr } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import VegIndicator from "@/components/VegIndicator";
import { toast } from "sonner";
import { useOrderSocket } from "@/hooks/useOrderSocket";

const STEPS = [
  { key: "pending", label: "Order placed", icon: Clock },
  { key: "accepted", label: "Accepted", icon: CheckCircle2 },
  { key: "preparing", label: "Preparing", icon: ChefHat },
  { key: "ready", label: "Ready", icon: Package },
  { key: "out_for_delivery", label: "On the way", icon: Bike },
  { key: "delivered", label: "Delivered", icon: CheckCircle2 },
];

export default function OrderTracking() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const timerRef = useRef(null);

  const fetchOrder = async () => {
    try {
      const { data } = await api.get(`/orders/${id}`);
      setOrder(data);
    } catch {}
  };

  useEffect(() => {
    fetchOrder();
    timerRef.current = setInterval(fetchOrder, 5000);
    return () => clearInterval(timerRef.current);
  }, [id]);

  const submitReview = async () => {
    try {
      await api.post("/reviews", {
        restaurant_id: order.restaurant_id,
        order_id: order.id,
        rating, comment,
      });
      toast.success("Thanks for your review!");
      setComment("");
    } catch (e) {
      toast.error(formatErr(e.response?.data?.detail));
    }
  };

  if (!order) {
    return <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
      <Skeleton className="h-32 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>;
  }

  const currentIdx = STEPS.findIndex((s) => s.key === order.status);
  const isCancelled = order.status === "cancelled";

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-heading text-2xl sm:text-3xl font-semibold">Order #{order.id.slice(0, 8)}</h1>
        <p className="text-sm text-muted-foreground mt-1">Placed on {new Date(order.created_at).toLocaleString()}</p>
      </div>

      {/* Timeline */}
      <section className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-6">
          <h3 className="font-heading text-lg font-semibold">Live status</h3>
          {live && (
            <span data-testid="live-badge" className="flex items-center gap-1.5 text-xs text-green-600 font-semibold">
              <Radio className="w-3.5 h-3.5 animate-pulse" /> LIVE
            </span>
          )}
        </div>
        {isCancelled ? (
          <div className="text-center py-6 text-red-500 font-semibold">Order cancelled</div>
        ) : (
          <ol className="relative space-y-6">
            {STEPS.map((s, i) => {
              const done = i <= currentIdx;
              const active = i === currentIdx;
              const Icon = s.icon;
              return (
                <li key={s.key} className="flex items-center gap-4">
                  <div className={`relative w-10 h-10 rounded-full grid place-items-center transition ${
                    done ? "bg-[#E23744] text-white" : "bg-secondary text-muted-foreground"
                  }`}>
                    {active && <span className="absolute inset-0 rounded-full ping-soft text-[#E23744]" />}
                    <Icon className="w-4 h-4 relative z-10" />
                  </div>
                  <div>
                    <div className={`font-semibold ${done ? "" : "text-muted-foreground"}`}>{s.label}</div>
                    {active && <div className="text-xs text-muted-foreground">In progress…</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Items */}
      <section className="bg-card border border-border rounded-2xl p-5">
        <div className="flex items-center gap-3 mb-4">
          {order.restaurant?.logo && <img src={order.restaurant.logo} alt="" className="w-12 h-12 rounded-lg object-cover" />}
          <div>
            <div className="font-heading font-semibold">{order.restaurant?.name}</div>
            <div className="text-sm text-muted-foreground">{order.restaurant?.address}</div>
          </div>
        </div>
        <div className="divide-y divide-border">
          {order.items.map((it, i) => (
            <div key={i} className="py-3 flex items-center gap-3">
              <VegIndicator isVeg={it.is_veg} />
              <div className="flex-1">{it.name} <span className="text-muted-foreground">× {it.quantity}</span></div>
              <div className="font-medium">{rupee(it.price * it.quantity)}</div>
            </div>
          ))}
        </div>
        <div className="border-t border-dashed border-border mt-3 pt-3 space-y-1 text-sm">
          <Row label="Subtotal" value={rupee(order.subtotal)} />
          <Row label="Delivery fee" value={rupee(order.delivery_fee)} />
          <Row label="Taxes" value={rupee(order.taxes)} />
          {order.discount > 0 && <Row label="Coupon" value={`- ${rupee(order.discount)}`} green />}
          <div className="flex items-center justify-between font-heading font-semibold pt-1">
            <span>Total paid</span><span>{rupee(order.total)}</span>
          </div>
          <div className="text-xs text-muted-foreground">Payment: {order.payment_method.toUpperCase()} • Status: {order.payment_status}</div>
        </div>
      </section>

      {/* Address */}
      <section className="bg-card border border-border rounded-2xl p-5">
        <h3 className="font-heading text-lg font-semibold mb-2">Delivering to</h3>
        <div className="text-sm">
          <div className="font-semibold">{order.address.label}</div>
          <div className="text-muted-foreground">{order.address.line1}, {order.address.city} - {order.address.pincode}</div>
          <div className="text-muted-foreground">📞 {order.address.phone}</div>
        </div>
      </section>

      {/* Rate */}
      {order.status === "delivered" && (
        <section className="bg-card border border-border rounded-2xl p-5" data-testid="review-section">
          <h3 className="font-heading text-lg font-semibold mb-3">Rate your experience</h3>
          <div className="flex gap-1 mb-3">
            {[1,2,3,4,5].map((n) => (
              <button key={n} data-testid={`star-${n}`} onClick={() => setRating(n)}>
                <Star className={`w-7 h-7 ${n <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`} />
              </button>
            ))}
          </div>
          <textarea
            data-testid="review-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Tell us about your meal…"
            className="w-full p-3 rounded-xl border border-border bg-background text-sm resize-none"
            rows={3}
          />
          <Button onClick={submitReview} data-testid="submit-review-btn" className="mt-3 bg-[#E23744] hover:bg-[#C92A36]">Submit review</Button>
        </section>
      )}
    </div>
  );
}

function Row({ label, value, green }) {
  return (
    <div className="flex items-center justify-between text-muted-foreground">
      <span>{label}</span>
      <span className={green ? "text-green-600" : "text-foreground"}>{value}</span>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { rupee } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_LABEL = {
  pending: "Pending", accepted: "Accepted", preparing: "Preparing",
  ready: "Ready", out_for_delivery: "Out for delivery",
  delivered: "Delivered", cancelled: "Cancelled",
};
const STATUS_COLOR = {
  pending: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
  accepted: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  preparing: "bg-orange-500/10 text-orange-700 dark:text-orange-400",
  ready: "bg-purple-500/10 text-purple-700 dark:text-purple-400",
  out_for_delivery: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  delivered: "bg-green-500/10 text-green-700 dark:text-green-400",
  cancelled: "bg-red-500/10 text-red-700 dark:text-red-400",
};

export default function Orders() {
  const [orders, setOrders] = useState(null);

  useEffect(() => {
    api.get("/orders").then(({ data }) => setOrders(data));
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-heading text-2xl sm:text-3xl font-semibold mb-6">Your orders</h1>
      {orders === null ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No orders yet.</div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link key={o.id} to={`/orders/${o.id}`} data-testid={`order-row-${o.id}`}
              className="block p-4 rounded-2xl border border-border bg-card hover:border-[#E23744]/30 transition">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded-md text-xs font-bold ${STATUS_COLOR[o.status]}`}>
                      {STATUS_LABEL[o.status]}
                    </span>
                    <span className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString()}</span>
                  </div>
                  <div className="font-heading font-semibold truncate">
                    Order #{o.id.slice(0, 8)}
                  </div>
                  <div className="text-sm text-muted-foreground truncate">
                    {o.items.map((it) => `${it.quantity}× ${it.name}`).join(", ")}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-heading font-semibold">{rupee(o.total)}</div>
                  <div className="text-xs text-muted-foreground">{o.payment_method.toUpperCase()}</div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

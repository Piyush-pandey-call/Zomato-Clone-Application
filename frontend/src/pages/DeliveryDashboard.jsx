import { useEffect, useState } from "react";
import api, { rupee, formatErr } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Bike, Package, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useUserSocket } from "@/hooks/useOrderSocket";

export default function DeliveryDashboard() {
  const { user } = useAuth();
  const [available, setAvailable] = useState([]);
  const [mine, setMine] = useState([]);

  const load = async () => {
    const [{ data: a }, { data: m }] = await Promise.all([
      api.get("/delivery/available"),
      api.get("/delivery/my-orders"),
    ]);
    setAvailable(a);
    setMine(m);
  };
  useEffect(() => {
    load();
    const id = setInterval(load, 15000); // fallback polling
    return () => clearInterval(id);
  }, []);

  // Live updates
  useUserSocket(user?.id, () => load());

  const accept = async (oid) => {
    try {
      await api.post(`/orders/${oid}/assign`);
      await api.patch(`/orders/${oid}/status`, { status: "out_for_delivery" });
      toast.success("Order accepted");
      load();
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };

  const markDelivered = async (oid) => {
    try {
      await api.patch(`/orders/${oid}/status`, { status: "delivered" });
      toast.success("Marked delivered");
      load();
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };

  const earnings = mine.filter(o => o.status === "delivered").length * 40;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="font-heading text-2xl sm:text-3xl font-semibold flex items-center gap-2">
        <Bike className="w-7 h-7 text-[#E23744]" /> Delivery Dashboard
      </h1>

      <div className="grid grid-cols-3 gap-4">
        <Stat label="Available orders" value={available.length} />
        <Stat label="My deliveries" value={mine.length} />
        <Stat label="Earnings" value={rupee(earnings)} />
      </div>

      <Tabs defaultValue="available">
        <TabsList>
          <TabsTrigger value="available" data-testid="delivery-tab-available">Available ({available.length})</TabsTrigger>
          <TabsTrigger value="mine" data-testid="delivery-tab-mine">My orders ({mine.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="available" className="mt-6 space-y-3">
          {available.length === 0 ? <p className="text-muted-foreground">No orders ready for pickup.</p> :
            available.map((o) => (
              <Card key={o.id}>
                <div className="flex-1 min-w-0">
                  <div className="font-heading font-semibold">#{o.id.slice(0,8)}</div>
                  <div className="text-sm text-muted-foreground truncate">{o.address.line1}, {o.address.city}</div>
                  <div className="text-xs text-muted-foreground">{o.items.length} items • {rupee(o.total)}</div>
                </div>
                <Button onClick={() => accept(o.id)} className="bg-[#E23744] hover:bg-[#C92A36]" data-testid={`accept-${o.id}`}>
                  <Package className="w-4 h-4 mr-1" /> Pick up
                </Button>
              </Card>
            ))
          }
        </TabsContent>
        <TabsContent value="mine" className="mt-6 space-y-3">
          {mine.length === 0 ? <p className="text-muted-foreground">No deliveries yet.</p> :
            mine.map((o) => (
              <Card key={o.id}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-heading font-semibold">#{o.id.slice(0,8)}</span>
                    <span className="text-xs px-2 py-0.5 rounded-md bg-secondary uppercase">{o.status}</span>
                  </div>
                  <div className="text-sm text-muted-foreground truncate">{o.address.line1}, {o.address.city}</div>
                </div>
                {o.status !== "delivered" && (
                  <Button onClick={() => markDelivered(o.id)} variant="outline" data-testid={`deliver-${o.id}`}>
                    <CheckCircle2 className="w-4 h-4 mr-1" /> Mark delivered
                  </Button>
                )}
              </Card>
            ))
          }
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="p-5 rounded-2xl border border-border bg-card">
      <div className="text-xs uppercase tracking-wider font-bold text-muted-foreground">{label}</div>
      <div className="font-heading text-2xl font-semibold mt-1">{value}</div>
    </div>
  );
}
function Card({ children }) {
  return <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4">{children}</div>;
}

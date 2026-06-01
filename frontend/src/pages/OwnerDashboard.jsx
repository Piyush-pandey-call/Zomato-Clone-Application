import { useEffect, useState } from "react";
import api, { rupee, formatErr } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import VegIndicator from "@/components/VegIndicator";
import { toast } from "sonner";
import { Plus, Trash2, ChefHat } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

const NEXT_STATUS = {
  pending: "accepted",
  accepted: "preparing",
  preparing: "ready",
};
const STATUS_LABEL = {
  pending: "Accept", accepted: "Mark Preparing", preparing: "Mark Ready",
};

export default function OwnerDashboard() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeR, setActiveR] = useState(null);
  const [menu, setMenu] = useState([]);

  const loadAll = async () => {
    const [{ data: r }, { data: o }] = await Promise.all([
      api.get("/owner/restaurants"),
      api.get("/owner/orders"),
    ]);
    setRestaurants(r);
    setOrders(o);
    if (r.length > 0) {
      const id = activeR || r[0].id;
      setActiveR(id);
      const { data } = await api.get(`/restaurants/${id}`);
      setMenu(data.menu);
    }
  };

  useEffect(() => { loadAll(); }, []);

  // Live updates via WebSocket — refresh orders on any order event
  useUserSocket(user?.id, (msg) => {
    if (msg.type === "order.created" || msg.type === "order.status") {
      api.get("/owner/orders").then(({ data }) => setOrders(data));
    }
  });

  useEffect(() => {
    if (activeR) api.get(`/restaurants/${activeR}`).then(({ data }) => setMenu(data.menu));
  }, [activeR]);

  const updateStatus = async (oid, status) => {
    try {
      await api.patch(`/orders/${oid}/status`, { status });
      toast.success(`Order ${status}`);
      loadAll();
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };

  const deleteItem = async (fid) => {
    if (!window.confirm("Delete this item?")) return;
    await api.delete(`/food-items/${fid}`);
    toast.success("Deleted");
    if (activeR) api.get(`/restaurants/${activeR}`).then(({ data }) => setMenu(data.menu));
  };

  const totalRevenue = orders.filter(o => o.status === "delivered").reduce((s, o) => s + o.total, 0);
  const todayOrders = orders.filter(o => new Date(o.created_at).toDateString() === new Date().toDateString()).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="font-heading text-2xl sm:text-3xl font-semibold">Restaurant Dashboard</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Today's orders" value={todayOrders} />
        <StatCard label="Total orders" value={orders.length} />
        <StatCard label="Revenue" value={rupee(totalRevenue)} />
        <StatCard label="Restaurants" value={restaurants.length} />
      </div>

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders" data-testid="owner-tab-orders">Orders</TabsTrigger>
          <TabsTrigger value="menu" data-testid="owner-tab-menu">Menu</TabsTrigger>
          <TabsTrigger value="restaurants" data-testid="owner-tab-restaurants">Restaurants</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-6 space-y-3">
          {orders.length === 0 && <p className="text-muted-foreground">No orders yet.</p>}
          {orders.map((o) => (
            <div key={o.id} data-testid={`owner-order-${o.id}`} className="bg-card border border-border rounded-2xl p-4 flex flex-col md:flex-row gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-heading font-semibold">#{o.id.slice(0,8)}</span>
                  <span className="text-xs px-2 py-0.5 rounded-md bg-secondary uppercase font-bold">{o.status}</span>
                </div>
                <div className="text-sm text-muted-foreground mt-1">{o.items.map(i => `${i.quantity}× ${i.name}`).join(", ")}</div>
                <div className="text-xs text-muted-foreground mt-1">{new Date(o.created_at).toLocaleString()}</div>
              </div>
              <div className="flex items-center gap-2">
                <div className="font-heading font-semibold">{rupee(o.total)}</div>
                {NEXT_STATUS[o.status] && (
                  <Button size="sm" onClick={() => updateStatus(o.id, NEXT_STATUS[o.status])} className="bg-[#E23744] hover:bg-[#C92A36]" data-testid={`advance-${o.id}`}>
                    {STATUS_LABEL[o.status]}
                  </Button>
                )}
                {o.status === "pending" && (
                  <Button size="sm" variant="outline" onClick={() => updateStatus(o.id, "cancelled")} data-testid={`reject-${o.id}`}>Reject</Button>
                )}
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="menu" className="mt-6 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <select value={activeR || ""} onChange={(e) => setActiveR(e.target.value)} className="px-3 py-2 rounded-lg border border-border bg-card" data-testid="owner-restaurant-select">
              {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            {activeR && <AddItemDialog restaurantId={activeR} onCreated={() => api.get(`/restaurants/${activeR}`).then(({ data }) => setMenu(data.menu))} />}
          </div>
          {menu.length === 0 ? <p className="text-muted-foreground">No items yet.</p> : (
            <div className="grid sm:grid-cols-2 gap-3">
              {menu.map((m) => (
                <div key={m.id} className="p-4 rounded-2xl border border-border bg-card flex gap-3">
                  {m.image && <img src={m.image} alt="" className="w-16 h-16 rounded-lg object-cover" />}
                  <div className="flex-1">
                    <div className="flex items-center gap-2"><VegIndicator isVeg={m.is_veg} /><span className="font-semibold">{m.name}</span></div>
                    <div className="text-sm text-muted-foreground">{m.category} • {rupee(m.price)}</div>
                  </div>
                  <button onClick={() => deleteItem(m.id)} className="text-muted-foreground hover:text-red-500" data-testid={`delete-item-${m.id}`}>
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="restaurants" className="mt-6 space-y-3">
          <AddRestaurantDialog onCreated={loadAll} />
          {restaurants.map((r) => (
            <div key={r.id} className="p-4 rounded-2xl border border-border bg-card flex items-center gap-3">
              {r.logo && <img src={r.logo} alt="" className="w-12 h-12 rounded-lg object-cover" />}
              <div className="flex-1">
                <div className="font-heading font-semibold">{r.name}</div>
                <div className="text-sm text-muted-foreground">{r.city} • {r.cuisines?.join(", ")}</div>
              </div>
              <span className={`text-xs px-2 py-1 rounded-md ${r.is_approved ? "bg-green-600/10 text-green-700 dark:text-green-400" : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"}`}>
                {r.is_approved ? "Approved" : "Pending"}
              </span>
            </div>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="p-5 rounded-2xl border border-border bg-card">
      <div className="text-xs uppercase tracking-wider font-bold text-muted-foreground">{label}</div>
      <div className="font-heading text-2xl font-semibold mt-1">{value}</div>
    </div>
  );
}

function AddItemDialog({ restaurantId, onCreated }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", price: "", category: "Main Course", description: "", image: "", is_veg: true });
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/food-items", { ...form, price: parseFloat(form.price), restaurant_id: restaurantId });
      toast.success("Item added");
      setOpen(false);
      onCreated?.();
      setForm({ name: "", price: "", category: "Main Course", description: "", image: "", is_veg: true });
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-[#E23744] hover:bg-[#C92A36]" data-testid="add-item-btn"><Plus className="w-4 h-4 mr-1" />Add item</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add food item</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input placeholder="Name" required value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} data-testid="item-name" />
          <Input placeholder="Price" type="number" step="0.01" required value={form.price} onChange={(e) => setForm({...form, price: e.target.value})} data-testid="item-price" />
          <Input placeholder="Category" value={form.category} onChange={(e) => setForm({...form, category: e.target.value})} />
          <ImageUpload label="Image" value={form.image} onChange={(v) => setForm({...form, image: v})} testid="item-image-upload" />
          <Input placeholder="Description" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_veg} onChange={(e) => setForm({...form, is_veg: e.target.checked})} />
            Vegetarian
          </label>
          <Button type="submit" className="w-full bg-[#E23744] hover:bg-[#C92A36]" data-testid="save-item-btn">Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddRestaurantDialog({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", cuisines: "", address: "", city: "Bangalore", cost_for_two: 500, logo: "", banner: "" });
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/restaurants", {
        ...form, cost_for_two: parseInt(form.cost_for_two),
        cuisines: form.cuisines.split(",").map(s => s.trim()).filter(Boolean),
      });
      toast.success("Restaurant submitted for approval");
      setOpen(false);
      onCreated?.();
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" data-testid="add-restaurant-btn"><Plus className="w-4 h-4 mr-1" />New restaurant</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Add restaurant</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3 max-h-[70vh] overflow-y-auto pr-2">
          <Input placeholder="Name" required value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} />
          <Input placeholder="Cuisines (comma separated)" value={form.cuisines} onChange={(e) => setForm({...form, cuisines: e.target.value})} />
          <Input placeholder="Address" required value={form.address} onChange={(e) => setForm({...form, address: e.target.value})} />
          <Input placeholder="City" required value={form.city} onChange={(e) => setForm({...form, city: e.target.value})} />
          <Input placeholder="Cost for two (₹)" type="number" required value={form.cost_for_two} onChange={(e) => setForm({...form, cost_for_two: e.target.value})} />
          <ImageUpload label="Logo" value={form.logo} onChange={(v) => setForm({...form, logo: v})} testid="restaurant-logo-upload" />
          <ImageUpload label="Banner" value={form.banner} onChange={(v) => setForm({...form, banner: v})} testid="restaurant-banner-upload" />
          <Input placeholder="Description" value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} />
          <Button type="submit" className="w-full bg-[#E23744] hover:bg-[#C92A36]">Submit</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

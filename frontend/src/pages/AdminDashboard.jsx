import { useEffect, useState } from "react";
import api, { rupee, formatErr } from "@/lib/api";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Users, Store, ShoppingBag, IndianRupee, CheckCircle2, XCircle, Ban } from "lucide-react";
import { toast } from "sonner";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from "recharts";

const STATUS_COLORS = {
  pending: "#F59E0B", accepted: "#3B82F6", preparing: "#F97316",
  ready: "#A855F7", out_for_delivery: "#6366F1", delivered: "#10B981", cancelled: "#EF4444",
};

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);

  const load = async () => {
    const [s, u, r, o] = await Promise.all([
      api.get("/admin/stats"),
      api.get("/admin/users"),
      api.get("/admin/restaurants"),
      api.get("/admin/orders"),
    ]);
    setStats(s.data); setUsers(u.data); setRestaurants(r.data); setOrders(o.data);
  };
  useEffect(() => { load(); }, []);

  const approve = async (rid, val) => {
    try {
      await api.patch(`/admin/restaurants/${rid}/approve?approve=${val}`);
      toast.success(val ? "Approved" : "Rejected");
      load();
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };

  const ban = async (uid, banned) => {
    try {
      await api.patch(`/admin/users/${uid}/ban?banned=${banned}`);
      toast.success(banned ? "User banned" : "User restored");
      load();
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };

  if (!stats) return <div className="p-12 text-center text-muted-foreground">Loading…</div>;

  const statusData = Object.entries(stats.orders_by_status).map(([k,v]) => ({ name: k, value: v }));
  const cuisineCount = {};
  restaurants.forEach(r => (r.cuisines||[]).forEach(c => cuisineCount[c] = (cuisineCount[c]||0)+1));
  const cuisineData = Object.entries(cuisineCount).slice(0,6).map(([name, count]) => ({ name, count }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="font-heading text-2xl sm:text-3xl font-semibold">Admin Dashboard</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Users" value={stats.users} icon={<Users className="w-4 h-4" />} />
        <StatCard label="Restaurants" value={stats.restaurants} icon={<Store className="w-4 h-4" />} />
        <StatCard label="Orders" value={stats.orders} icon={<ShoppingBag className="w-4 h-4" />} />
        <StatCard label="Revenue" value={rupee(stats.revenue)} icon={<IndianRupee className="w-4 h-4" />} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl border border-border bg-card">
          <h3 className="font-heading font-semibold mb-4">Orders by status</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80}>
                {statusData.map((e, i) => <Cell key={i} fill={STATUS_COLORS[e.name] || "#999"} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="p-5 rounded-2xl border border-border bg-card">
          <h3 className="font-heading font-semibold mb-4">Top cuisines</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={cuisineData}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Bar dataKey="count" fill="#E23744" radius={[8,8,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <Tabs defaultValue="approvals">
        <TabsList>
          <TabsTrigger value="approvals" data-testid="admin-tab-approvals">Approvals ({stats.pending_approvals})</TabsTrigger>
          <TabsTrigger value="restaurants" data-testid="admin-tab-restaurants">Restaurants</TabsTrigger>
          <TabsTrigger value="users" data-testid="admin-tab-users">Users</TabsTrigger>
          <TabsTrigger value="orders" data-testid="admin-tab-orders">Orders</TabsTrigger>
        </TabsList>

        <TabsContent value="approvals" className="mt-6 space-y-3">
          {restaurants.filter(r => !r.is_approved).map((r) => (
            <Card key={r.id}>
              <div className="flex-1">
                <div className="font-heading font-semibold">{r.name}</div>
                <div className="text-sm text-muted-foreground">{r.city} • {r.cuisines?.join(", ")}</div>
              </div>
              <Button size="sm" onClick={() => approve(r.id, true)} className="bg-green-600 hover:bg-green-700" data-testid={`approve-${r.id}`}>
                <CheckCircle2 className="w-4 h-4 mr-1" /> Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => approve(r.id, false)} data-testid={`reject-${r.id}`}>
                <XCircle className="w-4 h-4 mr-1" /> Reject
              </Button>
            </Card>
          ))}
          {restaurants.filter(r => !r.is_approved).length === 0 && <p className="text-muted-foreground">All caught up. No pending approvals.</p>}
        </TabsContent>

        <TabsContent value="restaurants" className="mt-6 space-y-3">
          {restaurants.map((r) => (
            <Card key={r.id}>
              <div className="flex-1">
                <div className="font-heading font-semibold">{r.name}</div>
                <div className="text-sm text-muted-foreground">{r.city} • {(r.rating||0).toFixed(1)}★ • {r.rating_count} reviews</div>
              </div>
              <span className={`text-xs px-2 py-1 rounded-md ${r.is_approved ? "bg-green-600/10 text-green-700 dark:text-green-400" : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"}`}>
                {r.is_approved ? "Live" : "Pending"}
              </span>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="users" className="mt-6 space-y-3">
          {users.map((u) => (
            <Card key={u.id}>
              <div className="flex-1">
                <div className="font-heading font-semibold">{u.name}</div>
                <div className="text-sm text-muted-foreground">{u.email} • <span className="capitalize">{u.role.replace("_"," ")}</span></div>
              </div>
              {u.role !== "admin" && (
                <Button size="sm" variant={u.banned ? "outline" : "destructive"} onClick={() => ban(u.id, !u.banned)} data-testid={`ban-${u.id}`}>
                  <Ban className="w-4 h-4 mr-1" /> {u.banned ? "Unban" : "Ban"}
                </Button>
              )}
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="orders" className="mt-6 space-y-3">
          {orders.slice(0, 50).map((o) => (
            <Card key={o.id}>
              <div className="flex-1 min-w-0">
                <div className="font-heading font-semibold">#{o.id.slice(0,8)}</div>
                <div className="text-sm text-muted-foreground truncate">{o.items.length} items • {new Date(o.created_at).toLocaleString()}</div>
              </div>
              <span className="text-xs px-2 py-1 rounded-md bg-secondary uppercase">{o.status}</span>
              <div className="font-heading font-semibold">{rupee(o.total)}</div>
            </Card>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ label, value, icon }) {
  return (
    <div className="p-5 rounded-2xl border border-border bg-card">
      <div className="text-xs uppercase tracking-wider font-bold text-muted-foreground flex items-center gap-1">{icon}{label}</div>
      <div className="font-heading text-2xl font-semibold mt-2">{value}</div>
    </div>
  );
}
function Card({ children }) {
  return <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3">{children}</div>;
}

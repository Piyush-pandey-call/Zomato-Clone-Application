import { useEffect, useState } from "react";
import api, { formatErr } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Home, Briefcase, MapPin, Trash2, Plus } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

export default function Profile() {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState([]);

  const load = () => api.get("/addresses").then(({ data }) => setAddresses(data));
  useEffect(() => { load(); }, []);

  const del = async (id) => {
    await api.delete(`/addresses/${id}`);
    toast.success("Address removed");
    load();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <section className="bg-card border border-border rounded-2xl p-6 flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#E23744] to-[#FF6B6B] text-white grid place-items-center text-2xl font-heading font-bold">
          {user?.name?.[0]?.toUpperCase()}
        </div>
        <div>
          <h1 className="font-heading text-2xl font-semibold">{user?.name}</h1>
          <p className="text-sm text-muted-foreground">{user?.email}</p>
          <p className="text-xs text-muted-foreground capitalize mt-1">{user?.role?.replace("_"," ")}</p>
        </div>
      </section>

      <section className="bg-card border border-border rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-heading text-lg font-semibold">Saved addresses</h2>
          <AddAddressDialog onCreated={load} />
        </div>
        {addresses.length === 0 ? (
          <p className="text-sm text-muted-foreground">You haven't saved any addresses yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {addresses.map((a) => (
              <div key={a.id} className="p-4 rounded-xl border border-border" data-testid={`profile-address-${a.id}`}>
                <div className="flex items-center justify-between">
                  <div className="font-semibold flex items-center gap-2">
                    {a.label === "Home" ? <Home className="w-4 h-4" /> : a.label === "Work" ? <Briefcase className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                    {a.label} {a.is_default && <span className="text-xs px-1.5 py-0.5 rounded bg-green-600/10 text-green-700 dark:text-green-400">Default</span>}
                  </div>
                  <button onClick={() => del(a.id)} className="text-muted-foreground hover:text-red-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-sm text-muted-foreground mt-1">{a.line1}, {a.line2 && `${a.line2}, `}{a.city} - {a.pincode}</div>
                <div className="text-xs text-muted-foreground mt-1">📞 {a.phone}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function AddAddressDialog({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ label: "Home", line1: "", line2: "", city: "Bangalore", pincode: "", phone: "" });
  const submit = async (e) => {
    e.preventDefault();
    try {
      await api.post("/addresses", { ...form, is_default: true });
      toast.success("Address saved");
      setOpen(false);
      onCreated?.();
    } catch (e) { toast.error(formatErr(e.response?.data?.detail)); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" data-testid="profile-add-address-btn"><Plus className="w-4 h-4 mr-1" /> Add</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Add address</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {["Home","Work","Other"].map((l) => (
              <button key={l} type="button" onClick={() => setForm({...form, label: l})}
                className={`py-2 rounded-lg border text-sm ${form.label === l ? "border-[#E23744] bg-[#E23744]/5" : "border-border"}`}>{l}</button>
            ))}
          </div>
          <Input placeholder="Address line 1" required value={form.line1} onChange={(e) => setForm({...form, line1: e.target.value})} />
          <Input placeholder="Address line 2" value={form.line2} onChange={(e) => setForm({...form, line2: e.target.value})} />
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="City" required value={form.city} onChange={(e) => setForm({...form, city: e.target.value})} />
            <Input placeholder="Pincode" required value={form.pincode} onChange={(e) => setForm({...form, pincode: e.target.value})} />
          </div>
          <Input placeholder="Phone" required value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} />
          <Button type="submit" className="w-full bg-[#E23744] hover:bg-[#C92A36]">Save</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

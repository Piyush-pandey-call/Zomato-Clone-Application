import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { formatErr } from "@/lib/api";
import { toast } from "sonner";

const ROLES = [
  { value: "customer", label: "Customer" },
  { value: "restaurant_owner", label: "Restaurant owner" },
  { value: "delivery_agent", label: "Delivery agent" },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", role: "customer" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await register(form);
      toast.success(`Welcome, ${u.name}!`);
      const dest = ({admin:"/admin", restaurant_owner:"/owner", delivery_agent:"/delivery"}[u.role]) || "/";
      navigate(dest, { replace: true });
    } catch (e) {
      toast.error(formatErr(e.response?.data?.detail));
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-[80vh] grid lg:grid-cols-2">
      <div className="hidden lg:block relative">
        <img src="https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=1200" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#E23744]/80 to-black/40" />
        <div className="relative h-full flex flex-col justify-end p-12 text-white">
          <h2 className="font-heading text-4xl font-bold leading-tight">Join the feast.</h2>
          <p className="mt-3 text-white/80 max-w-sm">Discover hand-picked restaurants and authentic flavours from your city.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="flex items-center gap-2 mb-8">
            <div className="w-9 h-9 rounded-xl bg-[#E23744] grid place-items-center text-white font-heading font-bold text-lg">z</div>
            <span className="font-heading font-bold text-xl">zomato</span>
          </Link>
          <h1 className="font-heading text-3xl font-semibold">Create your account</h1>
          <p className="text-muted-foreground text-sm mt-1">It only takes a minute.</p>
          <form onSubmit={submit} className="mt-6 space-y-3">
            <div>
              <Label>Full name</Label>
              <Input data-testid="reg-name" required value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} />
            </div>
            <div>
              <Label>Email</Label>
              <Input data-testid="reg-email" type="email" required value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} />
            </div>
            <div>
              <Label>Phone</Label>
              <Input data-testid="reg-phone" value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} />
            </div>
            <div>
              <Label>Password</Label>
              <Input data-testid="reg-password" type="password" required minLength={6} value={form.password} onChange={(e) => setForm({...form, password: e.target.value})} />
            </div>
            <div>
              <Label>I am a…</Label>
              <div className="grid grid-cols-3 gap-2 mt-1">
                {ROLES.map((r) => (
                  <button key={r.value} type="button" data-testid={`role-${r.value}`}
                    onClick={() => setForm({...form, role: r.value})}
                    className={`py-2 rounded-lg border text-xs font-semibold ${
                      form.role === r.value ? "border-[#E23744] bg-[#E23744]/5 text-[#E23744]" : "border-border"
                    }`}>
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <Button type="submit" disabled={busy} className="w-full bg-[#E23744] hover:bg-[#C92A36]" data-testid="register-submit-btn">
              {busy ? "Creating…" : "Sign up"}
            </Button>
          </form>
          <div className="mt-6 text-sm text-center text-muted-foreground">
            Already registered? <Link to="/login" className="text-[#E23744] font-semibold">Log in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

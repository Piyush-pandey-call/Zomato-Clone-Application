import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { formatErr } from "@/lib/api";
import { toast } from "sonner";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const u = await login(email, password);
      toast.success(`Welcome back, ${u.name}`);
      const dest = location.state?.from || ({admin:"/admin", restaurant_owner:"/owner", delivery_agent:"/delivery"}[u.role]) || "/";
      navigate(dest, { replace: true });
    } catch (e) {
      toast.error(formatErr(e.response?.data?.detail));
    } finally { setBusy(false); }
  };

  const demoFill = (e, p) => { setEmail(e); setPassword(p); };

  return (
    <div className="min-h-[80vh] grid lg:grid-cols-2">
      <div className="hidden lg:block relative">
        <img src="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200" alt="" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#E23744]/80 to-black/40" />
        <div className="relative h-full flex flex-col justify-end p-12 text-white">
          <h2 className="font-heading text-4xl font-bold leading-tight">Eat well.<br/>Order easy.</h2>
          <p className="mt-3 text-white/80 max-w-sm">Sign in to track orders, save favourites and get exclusive offers.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="flex items-center gap-2 mb-8">
            <div className="w-9 h-9 rounded-xl bg-[#E23744] grid place-items-center text-white font-heading font-bold text-lg">z</div>
            <span className="font-heading font-bold text-xl">zomato</span>
          </Link>
          <h1 className="font-heading text-3xl font-semibold">Log in</h1>
          <p className="text-muted-foreground text-sm mt-1">Welcome back, hungry one.</p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" data-testid="login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" data-testid="login-password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" disabled={busy} className="w-full bg-[#E23744] hover:bg-[#C92A36]" data-testid="login-submit-btn">
              {busy ? "Signing in…" : "Log in"}
            </Button>
          </form>
          <div className="mt-6 text-sm text-center text-muted-foreground">
            New here? <Link to="/register" className="text-[#E23744] font-semibold">Create an account</Link>
          </div>
          <div className="mt-8 border-t border-border pt-4">
            <p className="text-xs uppercase tracking-wider font-bold text-muted-foreground mb-2">Try demo accounts</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button type="button" data-testid="demo-customer" onClick={() => demoFill("user@zomatoclone.com","User@123")} className="px-3 py-2 rounded-lg border border-border hover:border-[#E23744] text-left">
                <div className="font-semibold">Customer</div>
                <div className="text-muted-foreground">user@zomatoclone.com</div>
              </button>
              <button type="button" data-testid="demo-owner" onClick={() => demoFill("owner@zomatoclone.com","Owner@123")} className="px-3 py-2 rounded-lg border border-border hover:border-[#E23744] text-left">
                <div className="font-semibold">Owner</div>
                <div className="text-muted-foreground">owner@zomatoclone.com</div>
              </button>
              <button type="button" data-testid="demo-rider" onClick={() => demoFill("rider@zomatoclone.com","Rider@123")} className="px-3 py-2 rounded-lg border border-border hover:border-[#E23744] text-left">
                <div className="font-semibold">Rider</div>
                <div className="text-muted-foreground">rider@zomatoclone.com</div>
              </button>
              <button type="button" data-testid="demo-admin" onClick={() => demoFill("admin@zomatoclone.com","Admin@123")} className="px-3 py-2 rounded-lg border border-border hover:border-[#E23744] text-left">
                <div className="font-semibold">Admin</div>
                <div className="text-muted-foreground">admin@zomatoclone.com</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

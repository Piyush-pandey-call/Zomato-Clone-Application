import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Home, Briefcase, MapPin, Plus, Tag, CreditCard, Wallet, IndianRupee } from "lucide-react";
import api, { rupee, formatErr } from "@/lib/api";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export default function Checkout() {
  const { cart, itemCount } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState([]);
  const [selectedAddr, setSelectedAddr] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("stripe");
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [rzpEnabled, setRzpEnabled] = useState(false);

  useEffect(() => {
    if (itemCount === 0) navigate("/cart");
  }, [itemCount, navigate]);

  useEffect(() => {
    api.get("/addresses").then(({ data }) => {
      setAddresses(data);
      const def = data.find((a) => a.is_default) || data[0];
      if (def) setSelectedAddr(def.id);
    });
    api.get("/payments/razorpay/config").then(({ data }) => setRzpEnabled(!!data.enabled));
  }, []);

  const reloadAddresses = async () => {
    const { data } = await api.get("/addresses");
    setAddresses(data);
    if (data.length > 0 && !selectedAddr) setSelectedAddr(data[0].id);
  };

  const applyCoupon = async () => {
    try {
      const { data } = await api.post(`/coupons/apply?code=${encodeURIComponent(coupon)}&subtotal=${cart.subtotal}`);
      setAppliedCoupon(data);
      toast.success(`Coupon applied — saved ${rupee(data.discount)}`);
    } catch (e) {
      setAppliedCoupon(null);
      toast.error(formatErr(e.response?.data?.detail));
    }
  };

  const placeOrder = async () => {
    if (!selectedAddr) return toast.error("Please select a delivery address");
    try {
      setPlacing(true);
      const { data: order } = await api.post("/orders", {
        address_id: selectedAddr,
        payment_method: paymentMethod,
        coupon_code: appliedCoupon?.coupon?.code,
      });
      if (paymentMethod === "stripe") {
        const { data } = await api.post("/payments/checkout", {
          order_id: order.id,
          origin_url: window.location.origin,
        });
        window.location.href = data.url;
      } else if (paymentMethod === "razorpay") {
        if (!rzpEnabled) {
          toast.error("Razorpay not configured yet. Choose Stripe or COD.");
          setPlacing(false);
          return;
        }
        const ok = await loadRazorpayScript();
        if (!ok) { toast.error("Could not load Razorpay"); setPlacing(false); return; }
        const { data } = await api.post(`/payments/razorpay/create-order?order_id=${order.id}`);
        const options = {
          key: data.key_id,
          amount: data.amount,
          currency: data.currency,
          name: "Zomato Clone",
          description: `Order #${order.id.slice(0,8)}`,
          order_id: data.razorpay_order_id,
          prefill: { name: user?.name, email: user?.email },
          theme: { color: "#E23744" },
          handler: async (res) => {
            try {
              await api.post(`/payments/razorpay/verify?razorpay_order_id=${res.razorpay_order_id}&razorpay_payment_id=${res.razorpay_payment_id}&razorpay_signature=${res.razorpay_signature}`);
              toast.success("Payment successful!");
              navigate(`/orders/${order.id}`);
            } catch (e) {
              toast.error(formatErr(e.response?.data?.detail));
            }
          },
          modal: {
            ondismiss: () => setPlacing(false),
          },
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        toast.success("Order placed!");
        navigate(`/orders/${order.id}`);
      }
    } catch (e) {
      toast.error(formatErr(e.response?.data?.detail));
    } finally {
      if (paymentMethod !== "razorpay") setPlacing(false);
    }
  };

  const taxes = +(cart.subtotal * 0.05).toFixed(2);
  const deliveryFee = 40;
  const discount = appliedCoupon?.discount || 0;
  const total = +(cart.subtotal + taxes + deliveryFee - discount).toFixed(2);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <h1 className="font-heading text-2xl sm:text-3xl font-semibold">Checkout</h1>

        {/* Address */}
        <section className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading text-lg font-semibold">Delivery address</h3>
            <AddAddressDialog onCreated={reloadAddresses} />
          </div>
          {addresses.length === 0 ? (
            <p className="text-sm text-muted-foreground">No saved addresses. Add one to continue.</p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {addresses.map((a) => (
                <button
                  key={a.id}
                  data-testid={`address-${a.id}`}
                  onClick={() => setSelectedAddr(a.id)}
                  className={`text-left p-4 rounded-xl border transition ${
                    selectedAddr === a.id ? "border-[#E23744] bg-[#E23744]/5" : "border-border hover:border-[#E23744]/50"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {a.label === "Home" ? <Home className="w-4 h-4" /> : a.label === "Work" ? <Briefcase className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                    {a.label}
                  </div>
                  <div className="text-sm text-muted-foreground mt-1">{a.line1}, {a.line2 && `${a.line2}, `}{a.city} - {a.pincode}</div>
                  <div className="text-xs text-muted-foreground mt-1">📞 {a.phone}</div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Payment */}
        <section className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-heading text-lg font-semibold mb-4">Payment method</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <PaymentOption testid="pay-stripe" active={paymentMethod === "stripe"} onClick={() => setPaymentMethod("stripe")} icon={<CreditCard className="w-4 h-4" />} title="Card / UPI" desc="Stripe checkout (Test mode)" />
            <PaymentOption testid="pay-cod" active={paymentMethod === "cod"} onClick={() => setPaymentMethod("cod")} icon={<Wallet className="w-4 h-4" />} title="Cash on Delivery" desc="Pay at your doorstep" />
          </div>
        </section>

        {/* Coupon */}
        <section className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-heading text-lg font-semibold mb-4">Apply coupon</h3>
          <div className="flex gap-2">
            <div className="flex items-center gap-2 flex-1 px-3 border border-border rounded-lg">
              <Tag className="w-4 h-4 text-muted-foreground" />
              <Input data-testid="coupon-input" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Try WELCOME50" className="border-0 px-0 focus-visible:ring-0" />
            </div>
            <Button data-testid="apply-coupon-btn" variant="outline" onClick={applyCoupon}>Apply</Button>
          </div>
          {appliedCoupon && (
            <div className="mt-3 text-sm text-green-600 font-medium">
              ✓ {appliedCoupon.coupon.code}: {appliedCoupon.coupon.description}
            </div>
          )}
        </section>
      </div>

      <aside className="bg-card border border-border rounded-2xl p-5 h-fit sticky top-20 space-y-2 text-sm">
        <h3 className="font-heading text-lg font-semibold">Bill summary</h3>
        <Row label="Item total" value={rupee(cart.subtotal)} />
        <Row label="Delivery fee" value={rupee(deliveryFee)} />
        <Row label="Taxes (5%)" value={rupee(taxes)} />
        {discount > 0 && <Row label="Coupon discount" value={`- ${rupee(discount)}`} green />}
        <div className="border-t border-dashed border-border pt-2 flex items-center justify-between font-heading font-semibold text-base">
          <span>To pay</span>
          <span data-testid="checkout-total">{rupee(total)}</span>
        </div>
        <Button
          data-testid="place-order-btn"
          disabled={placing || !selectedAddr}
          onClick={placeOrder}
          className="w-full mt-4 bg-[#E23744] hover:bg-[#C92A36]"
        >
          {placing ? "Placing..." : paymentMethod === "stripe" ? `Pay ${rupee(total)}` : `Place order`}
        </Button>
      </aside>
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

function PaymentOption({ active, onClick, icon, title, desc, testid, disabled }) {
  return (
    <button
      data-testid={testid}
      onClick={onClick}
      disabled={disabled}
      className={`text-left p-4 rounded-xl border transition disabled:opacity-50 disabled:cursor-not-allowed ${active ? "border-[#E23744] bg-[#E23744]/5" : "border-border hover:border-[#E23744]/50"}`}
    >
      <div className="flex items-center gap-2 font-semibold">{icon}{title}</div>
      <div className="text-sm text-muted-foreground mt-1">{desc}</div>
    </button>
  );
}

function AddAddressDialog({ onCreated }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ label: "Home", line1: "", line2: "", city: "Bangalore", pincode: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/addresses", { ...form, is_default: true });
      toast.success("Address saved");
      setOpen(false);
      onCreated?.();
    } catch (e) {
      toast.error(formatErr(e.response?.data?.detail));
    } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" data-testid="add-address-btn"><Plus className="w-4 h-4 mr-1" /> Add</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add address</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {["Home","Work","Other"].map((l) => (
              <button key={l} type="button" onClick={() => setForm({...form, label: l})}
                className={`py-2 rounded-lg border text-sm ${form.label === l ? "border-[#E23744] bg-[#E23744]/5" : "border-border"}`}>
                {l}
              </button>
            ))}
          </div>
          <Field label="Address line 1" value={form.line1} onChange={(v) => setForm({...form, line1: v})} testid="addr-line1" required />
          <Field label="Address line 2" value={form.line2} onChange={(v) => setForm({...form, line2: v})} testid="addr-line2" />
          <div className="grid grid-cols-2 gap-2">
            <Field label="City" value={form.city} onChange={(v) => setForm({...form, city: v})} testid="addr-city" required />
            <Field label="Pincode" value={form.pincode} onChange={(v) => setForm({...form, pincode: v})} testid="addr-pincode" required />
          </div>
          <Field label="Phone" value={form.phone} onChange={(v) => setForm({...form, phone: v})} testid="addr-phone" required />
          <Button type="submit" disabled={busy} className="w-full bg-[#E23744] hover:bg-[#C92A36]" data-testid="save-address-btn">
            {busy ? "Saving..." : "Save address"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, value, onChange, testid, ...rest }) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input data-testid={testid} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
    </div>
  );
}

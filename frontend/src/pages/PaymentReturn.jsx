import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";

export default function PaymentReturn() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const orderId = params.get("order_id");
  const navigate = useNavigate();
  const [status, setStatus] = useState("checking"); // checking | success | failed | timeout
  const attempts = useRef(0);

  useEffect(() => {
    if (!sessionId) { setStatus("failed"); return; }
    let cancelled = false;
    const poll = async () => {
      try {
        const { data } = await api.get(`/payments/status/${sessionId}`);
        if (data.payment_status === "paid") {
          setStatus("success");
          return;
        }
        if (data.status === "expired") {
          setStatus("failed");
          return;
        }
        if (++attempts.current >= 8) {
          setStatus("timeout");
          return;
        }
        if (!cancelled) setTimeout(poll, 2000);
      } catch {
        if (++attempts.current >= 8) setStatus("timeout");
        else if (!cancelled) setTimeout(poll, 2000);
      }
    };
    poll();
    return () => { cancelled = true; };
  }, [sessionId]);

  return (
    <div className="max-w-md mx-auto px-4 py-20 text-center">
      {status === "checking" && (
        <>
          <Loader2 className="w-12 h-12 animate-spin text-[#E23744] mx-auto" />
          <h2 className="font-heading text-2xl font-semibold mt-6">Confirming payment…</h2>
          <p className="text-muted-foreground mt-2 text-sm">Hang tight while we verify with Stripe.</p>
        </>
      )}
      {status === "success" && (
        <>
          <CheckCircle2 className="w-16 h-16 text-green-600 mx-auto" />
          <h2 className="font-heading text-2xl font-semibold mt-6" data-testid="payment-success-heading">Payment successful 🎉</h2>
          <p className="text-muted-foreground mt-2">Your order has been confirmed. Track it now.</p>
          <Button onClick={() => navigate(`/orders/${orderId}`)} data-testid="track-order-btn" className="mt-6 bg-[#E23744] hover:bg-[#C92A36]">Track order</Button>
        </>
      )}
      {(status === "failed" || status === "timeout") && (
        <>
          <XCircle className="w-16 h-16 text-red-500 mx-auto" />
          <h2 className="font-heading text-2xl font-semibold mt-6">Payment {status === "timeout" ? "still processing" : "failed"}</h2>
          <p className="text-muted-foreground mt-2 text-sm">{status === "timeout" ? "We're still confirming with Stripe. Check your orders later." : "We couldn't confirm your payment. Try again."}</p>
          <Button onClick={() => navigate("/orders")} className="mt-6">Go to orders</Button>
        </>
      )}
    </div>
  );
}

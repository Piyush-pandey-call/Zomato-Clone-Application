import { useState } from "react";
import { MessageCircle, X, Send } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

export default function SupportChat() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([{ from: "bot", text: "Hi! Need help with anything?" }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  const send = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    const userMsg = input.trim();
    setMsgs((m) => [...m, { from: "me", text: userMsg }]);
    setInput("");
    setBusy(true);
    try {
      const { data } = await api.post("/support/chat", { message: userMsg });
      setMsgs((m) => [...m, { from: "bot", text: data.reply }]);
    } catch {
      setMsgs((m) => [...m, { from: "bot", text: "Sorry, something went wrong." }]);
    } finally { setBusy(false); }
  };

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        data-testid="support-chat-toggle"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-[#E23744] hover:bg-[#C92A36] text-white grid place-items-center shadow-xl transition"
        aria-label="Support"
      >
        {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
      </button>
      {open && (
        <div className="fixed bottom-24 right-6 z-40 w-80 max-w-[calc(100vw-3rem)] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-3 bg-[#E23744] text-white">
            <div className="font-heading font-semibold">Zomato Support</div>
            <div className="text-xs opacity-90">We typically reply instantly.</div>
          </div>
          <div className="h-72 overflow-y-auto p-3 space-y-2 bg-background">
            {msgs.map((m, i) => (
              <div key={i} className={`flex ${m.from === "me" ? "justify-end" : "justify-start"}`}>
                <div className={`px-3 py-2 rounded-2xl text-sm max-w-[80%] ${
                  m.from === "me" ? "bg-[#E23744] text-white" : "bg-secondary"
                }`}>{m.text}</div>
              </div>
            ))}
          </div>
          <form onSubmit={send} className="border-t border-border p-2 flex gap-2">
            <input
              data-testid="support-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message…"
              className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-sm outline-none focus:border-[#E23744]"
            />
            <button type="submit" disabled={busy} className="w-9 h-9 grid place-items-center rounded-lg bg-[#E23744] hover:bg-[#C92A36] text-white disabled:opacity-50">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

import { useRef, useState } from "react";
import api, { API_BASE, formatErr } from "@/lib/api";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";

/**
 * Image upload field — uploads to backend object storage and emits a URL via onChange.
 * Falls back to URL input mode when user clicks "Or paste URL".
 */
export default function ImageUpload({ label, value, onChange, testid }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("upload");

  const handlePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Max 5MB"); return; }
    const form = new FormData();
    form.append("file", file);
    try {
      setBusy(true);
      const { data } = await api.post("/uploads", form, { headers: { "Content-Type": "multipart/form-data" } });
      // Backend returns a relative /api/files/... URL — convert to absolute
      const fullUrl = `${process.env.REACT_APP_BACKEND_URL}${data.url}`;
      onChange(fullUrl);
      toast.success("Uploaded");
    } catch (err) {
      toast.error(formatErr(err.response?.data?.detail));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs uppercase tracking-wider font-bold text-muted-foreground">{label}</span>
        <button type="button" onClick={() => setMode(mode === "upload" ? "url" : "upload")}
          className="text-xs text-[#E23744] hover:underline">
          {mode === "upload" ? "Or paste URL" : "Upload file"}
        </button>
      </div>
      {mode === "upload" ? (
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} disabled={busy}
            data-testid={testid}
            className="flex-1 px-3 py-2 border border-dashed border-border rounded-lg hover:border-[#E23744] flex items-center gap-2 text-sm">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {busy ? "Uploading…" : "Choose image"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="text-muted-foreground hover:text-red-500">
              <X className="w-4 h-4" />
            </button>
          )}
          <input ref={inputRef} type="file" accept="image/*" hidden onChange={handlePick} />
        </div>
      ) : (
        <input value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder="https://…"
          className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm outline-none focus:border-[#E23744]" />
      )}
      {value && (
        <img src={value} alt="" className="mt-2 w-full h-24 object-cover rounded-lg border border-border" />
      )}
    </div>
  );
}

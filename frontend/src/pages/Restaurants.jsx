import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal } from "lucide-react";
import api from "@/lib/api";
import RestaurantCard from "@/components/RestaurantCard";
import { Skeleton } from "@/components/ui/skeleton";

const FILTERS = [
  { key: "rating_high", label: "Rating 4.0+" },
  { key: "veg", label: "Pure Veg" },
  { key: "fast", label: "Fast Delivery" },
  { key: "cheap", label: "Under ₹500 for two" },
];

const SORT = [
  { key: "rating", label: "Rating" },
  { key: "delivery_time", label: "Delivery time" },
  { key: "cost", label: "Cost (low → high)" },
];

export default function Restaurants() {
  const [params, setParams] = useSearchParams();
  const initialQ = params.get("q") || "";
  const [q, setQ] = useState(initialQ);
  const [sort, setSort] = useState("rating");
  const [active, setActive] = useState(new Set());
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQ(initialQ);
  }, [initialQ]);

  useEffect(() => {
    setLoading(true);
    const search = q || initialQ;
    api.get(`/restaurants`, {
      params: {
        q: search || undefined,
        sort,
        veg_only: active.has("veg") ? true : undefined,
        min_rating: active.has("rating_high") ? 4.0 : undefined,
      },
    })
      .then(({ data }) => setList(data.items))
      .finally(() => setLoading(false));
  }, [q, sort, active, initialQ]);

  const visible = useMemo(() => {
    let arr = [...list];
    if (active.has("fast")) arr = arr.filter((r) => r.delivery_time_min <= 35);
    if (active.has("cheap")) arr = arr.filter((r) => r.cost_for_two <= 500);
    return arr;
  }, [list, active]);

  const toggle = (k) => {
    const next = new Set(active);
    next.has(k) ? next.delete(k) : next.add(k);
    setActive(next);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-heading text-3xl sm:text-4xl font-semibold">Restaurants in Bangalore</h1>

      <div className="mt-6 flex flex-col gap-4">
        <form
          onSubmit={(e) => { e.preventDefault(); setParams({ q }); }}
          className="flex items-center gap-2 bg-card border border-border rounded-xl px-3 py-1 max-w-xl"
        >
          <Search className="w-4 h-4 text-muted-foreground" />
          <input
            data-testid="restaurants-search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search restaurants, cuisines or dishes"
            className="flex-1 bg-transparent outline-none py-2 text-sm"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wider font-bold text-muted-foreground flex items-center gap-1">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters:
          </span>
          {FILTERS.map((f) => {
            const on = active.has(f.key);
            return (
              <button
                key={f.key}
                data-testid={`filter-${f.key}`}
                onClick={() => toggle(f.key)}
                className={`px-3 py-1.5 rounded-full text-sm border transition ${
                  on
                    ? "bg-[#E23744] text-white border-[#E23744]"
                    : "border-border hover:border-[#E23744]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Sort by</span>
            <select
              data-testid="sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="bg-card border border-border rounded-md px-2 py-1.5 text-sm"
            >
              {SORT.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-2xl" />)
          : visible.length === 0
          ? <div className="col-span-full text-center py-20 text-muted-foreground">No restaurants match your filters.</div>
          : visible.map((r, i) => <RestaurantCard key={r.id} r={r} index={i} />)}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, MapPin, ArrowRight, Pizza, Utensils, Coffee, Salad } from "lucide-react";
import api from "@/lib/api";
import RestaurantCard from "@/components/RestaurantCard";
import { Skeleton } from "@/components/ui/skeleton";

const COLLECTIONS = [
  { label: "Pizza", icon: Pizza, q: "pizza" },
  { label: "Biryani", icon: Utensils, q: "biryani" },
  { label: "Burgers", icon: Utensils, q: "burger" },
  { label: "Healthy", icon: Salad, q: "healthy" },
  { label: "Cafe", icon: Coffee, q: "cafe" },
];

export default function Home() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/restaurants?limit=8")
      .then(({ data }) => setRestaurants(data.items))
      .finally(() => setLoading(false));
  }, []);

  const onSearch = (e) => {
    e.preventDefault();
    navigate(`/restaurants?q=${encodeURIComponent(search)}`);
  };

  return (
    <>
      {/* HERO */}
      <section className="relative min-h-[560px] flex items-center" data-testid="hero-section">
        <div className="absolute inset-0">
          <img
            src="https://images.pexels.com/photos/4109136/pexels-photo-4109136.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=1600"
            alt=""
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/55" />
        </div>
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-24 sm:py-32">
          <h1 className="font-heading text-white text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight max-w-3xl animate-float-in">
            Discover the best food &amp; drinks in <span className="brand-text">Bangalore</span>
          </h1>
          <p className="mt-4 text-white/80 text-lg max-w-xl animate-float-in" style={{ animationDelay: "100ms" }}>
            Order from your favourite restaurants and get it delivered hot to your door.
          </p>

          <form
            onSubmit={onSearch}
            data-testid="hero-search-form"
            className="mt-8 flex flex-col sm:flex-row items-stretch gap-2 bg-white dark:bg-[#141414] rounded-2xl p-2 shadow-xl max-w-2xl animate-float-in"
            style={{ animationDelay: "200ms" }}
          >
            <div className="flex items-center gap-2 px-3 border-r border-border min-w-[140px]">
              <MapPin className="w-4 h-4 text-[#E23744]" />
              <span className="text-sm font-medium">Bangalore</span>
            </div>
            <div className="flex items-center gap-2 flex-1 px-3">
              <Search className="w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="hero-search-input"
                placeholder="Search for restaurants, cuisines or dishes"
                className="w-full bg-transparent outline-none py-3 text-sm"
              />
            </div>
            <button
              type="submit"
              data-testid="hero-search-btn"
              className="bg-[#E23744] hover:bg-[#C92A36] text-white font-semibold px-6 py-3 rounded-xl transition flex items-center justify-center gap-1"
            >
              Search <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>

      {/* COLLECTIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h2 className="font-heading text-2xl sm:text-3xl font-semibold mb-6">What's on your mind?</h2>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
          {COLLECTIONS.map((c) => (
            <button
              key={c.label}
              data-testid={`collection-${c.label.toLowerCase()}`}
              onClick={() => navigate(`/restaurants?q=${c.q}`)}
              className="shrink-0 flex flex-col items-center gap-2 px-6 py-4 rounded-2xl border border-border hover:border-[#E23744] hover:bg-[#E23744]/5 transition min-w-[120px]"
            >
              <div className="w-12 h-12 rounded-full bg-[#E23744]/10 grid place-items-center">
                <c.icon className="w-5 h-5 text-[#E23744]" />
              </div>
              <span className="text-sm font-medium">{c.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* TOP RESTAURANTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-heading text-2xl sm:text-3xl font-semibold">Top rated near you</h2>
            <p className="text-sm text-muted-foreground mt-1">Hand-picked spots loved by locals</p>
          </div>
          <button
            onClick={() => navigate("/restaurants")}
            data-testid="see-all-restaurants"
            className="text-sm font-semibold text-[#E23744] hover:underline"
          >
            See all →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {loading
            ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-2xl" />)
            : restaurants.map((r, i) => <RestaurantCard key={r.id} r={r} index={i} />)}
        </div>
      </section>

      {/* CTA Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-3xl bg-gradient-to-br from-[#E23744] to-[#C92A36] p-8 sm:p-12 text-white flex flex-col md:flex-row items-center gap-8 overflow-hidden relative">
          <div className="flex-1 z-10">
            <h3 className="font-heading text-3xl sm:text-4xl font-bold">Hungry? You're in luck.</h3>
            <p className="mt-2 text-white/90 max-w-md">Use code <span className="font-bold bg-white/20 px-2 py-0.5 rounded">WELCOME50</span> for 50% off your first order.</p>
            <button
              data-testid="cta-explore-btn"
              onClick={() => navigate("/restaurants")}
              className="mt-6 px-6 py-3 bg-white text-[#E23744] font-semibold rounded-xl hover:bg-white/90 transition"
            >
              Explore restaurants
            </button>
          </div>
          <div className="hidden md:block w-64 h-64 rounded-full bg-white/10" />
        </div>
      </section>
    </>
  );
}

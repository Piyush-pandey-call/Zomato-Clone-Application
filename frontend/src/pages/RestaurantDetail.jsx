import { useEffect, useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import { Star, Clock, MapPin, Heart, Share2 } from "lucide-react";
import api from "@/lib/api";
import FoodItemCard from "@/components/FoodItemCard";
import VegIndicator from "@/components/VegIndicator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { rupee } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

export default function RestaurantDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    api.get(`/restaurants/${id}`).then(({ data }) => setData(data));
    api.get(`/restaurants/${id}/reviews`).then(({ data }) => setReviews(data));
  }, [id]);

  const categories = useMemo(() => {
    if (!data) return [];
    const map = {};
    data.menu.forEach((m) => {
      if (vegOnly && !m.is_veg) return;
      (map[m.category] = map[m.category] || []).push(m);
    });
    return Object.entries(map);
  }, [data, vegOnly]);

  const toggleWishlist = async () => {
    if (!user) return toast.error("Login required");
    const { data } = await api.post(`/wishlist/${id}`);
    toast.success(data.in_wishlist ? "Added to wishlist" : "Removed from wishlist");
  };

  if (!data) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const r = data.restaurant;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="rounded-3xl overflow-hidden relative h-56 sm:h-72 bg-secondary">
        {r.banner && (
          <img src={r.banner} alt={r.name} className="w-full h-full object-cover" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-white">
          <div>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold drop-shadow">{r.name}</h1>
            <p className="text-white/90 text-sm mt-1">{r.cuisines?.join(" • ")}</p>
          </div>
          <div className="flex gap-2">
            <button data-testid="wishlist-toggle" onClick={toggleWishlist} className="w-10 h-10 grid place-items-center rounded-xl bg-black/40 backdrop-blur hover:bg-black/60 transition">
              <Heart className="w-4 h-4" />
            </button>
            <button className="w-10 h-10 grid place-items-center rounded-xl bg-black/40 backdrop-blur hover:bg-black/60 transition">
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
        <Stat label="Rating" value={(r.rating || 0).toFixed(1)} sub={`${r.rating_count || 0} reviews`} icon={<Star className="w-4 h-4 fill-current text-green-600" />} />
        <Stat label="Delivery" value={`${r.delivery_time_min} min`} sub="From restaurant" icon={<Clock className="w-4 h-4" />} />
        <Stat label="Cost for two" value={rupee(r.cost_for_two)} sub="Approx" />
        <Stat label="Location" value={r.city} sub={r.address} icon={<MapPin className="w-4 h-4" />} />
      </div>

      <Tabs defaultValue="menu" className="mt-10">
        <TabsList>
          <TabsTrigger value="menu" data-testid="tab-menu">Menu</TabsTrigger>
          <TabsTrigger value="reviews" data-testid="tab-reviews">Reviews ({reviews.length})</TabsTrigger>
          <TabsTrigger value="about" data-testid="tab-about">About</TabsTrigger>
        </TabsList>
        <TabsContent value="menu" className="mt-6">
          <div className="flex items-center gap-3 mb-4">
            <label className="flex items-center gap-2 cursor-pointer text-sm">
              <input type="checkbox" data-testid="veg-only-toggle" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="sr-only peer" />
              <span className="w-10 h-5 bg-secondary peer-checked:bg-green-600 rounded-full relative transition">
                <span className="absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full peer-checked:translate-x-5 transition-transform" />
              </span>
              Veg only
            </label>
            <VegIndicator isVeg={true} />
          </div>
          {categories.length === 0 && <p className="text-muted-foreground">No items</p>}
          {categories.map(([cat, items]) => (
            <section key={cat} className="mb-10">
              <h3 className="font-heading text-xl font-semibold mb-4">{cat} <span className="text-muted-foreground font-normal text-sm">({items.length})</span></h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {items.map((it) => <FoodItemCard key={it.id} item={it} />)}
              </div>
            </section>
          ))}
        </TabsContent>
        <TabsContent value="reviews" className="mt-6 space-y-4">
          {reviews.length === 0 && <p className="text-muted-foreground">No reviews yet.</p>}
          {reviews.map((rv) => (
            <div key={rv.id} data-testid={`review-${rv.id}`} className="p-4 rounded-2xl border border-border bg-card">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#E23744] text-white grid place-items-center font-bold">{rv.user_name?.[0]}</div>
                <div>
                  <div className="font-semibold">{rv.user_name}</div>
                  <div className="flex items-center gap-1 text-xs"><Star className="w-3 h-3 fill-current text-green-600" /> {rv.rating}/5</div>
                </div>
              </div>
              {rv.comment && <p className="mt-2 text-sm">{rv.comment}</p>}
            </div>
          ))}
        </TabsContent>
        <TabsContent value="about" className="mt-6">
          <p className="text-muted-foreground">{r.description}</p>
          <p className="mt-2 text-sm">{r.address}, {r.city}</p>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Stat({ label, value, sub, icon }) {
  return (
    <div className="p-4 rounded-2xl border border-border bg-card">
      <div className="text-xs uppercase tracking-wider text-muted-foreground font-bold">{label}</div>
      <div className="mt-1 flex items-center gap-1.5 font-heading text-lg font-semibold">{icon}{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5 truncate">{sub}</div>
    </div>
  );
}

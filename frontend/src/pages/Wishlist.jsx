import { useEffect, useState } from "react";
import api from "@/lib/api";
import RestaurantCard from "@/components/RestaurantCard";
import { Heart } from "lucide-react";

export default function Wishlist() {
  const [list, setList] = useState([]);
  useEffect(() => { api.get("/wishlist").then(({ data }) => setList(data)); }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-heading text-2xl sm:text-3xl font-semibold mb-6 flex items-center gap-2">
        <Heart className="w-6 h-6 text-[#E23744] fill-current" /> Wishlist
      </h1>
      {list.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No favourites yet. Tap the heart on any restaurant to save it.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {list.map((r, i) => <RestaurantCard key={r.id} r={r} index={i} />)}
        </div>
      )}
    </div>
  );
}

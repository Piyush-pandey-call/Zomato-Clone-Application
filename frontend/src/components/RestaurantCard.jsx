import { Link } from "react-router-dom";
import { Star, Clock } from "lucide-react";
import { rupee } from "@/lib/api";

export default function RestaurantCard({ r, index = 0 }) {
  return (
    <Link
      to={`/restaurants/${r.id}`}
      data-testid={`restaurant-card-${r.id}`}
      className="group block animate-fade-up"
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="card-lift bg-card border border-border rounded-2xl overflow-hidden">
        <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
          {r.banner || r.logo ? (
            <img
              src={r.banner || r.logo}
              alt={r.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-muted-foreground">No image</div>
          )}
          <div className="absolute top-3 left-3 px-2 py-1 rounded-md bg-black/70 text-white text-[11px] font-semibold backdrop-blur">
            {r.delivery_time_min} min
          </div>
          {r.veg_only && (
            <div className="absolute top-3 right-3 px-2 py-1 rounded-md bg-green-600 text-white text-[10px] font-bold uppercase tracking-wider">
              Pure veg
            </div>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-heading font-semibold text-base truncate">{r.name}</h3>
            <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-green-600 text-white text-xs font-bold shrink-0">
              <Star className="w-3 h-3 fill-current" />
              {(r.rating || 0).toFixed(1)}
            </div>
          </div>
          <p className="text-sm text-muted-foreground mt-1 truncate">{r.cuisines?.join(" • ")}</p>
          <div className="border-t border-dashed border-border mt-3 pt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {r.delivery_time_min} min</span>
            <span>{rupee(r.cost_for_two)} for two</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

import { Link } from "react-router-dom";
import { Instagram, Twitter, Facebook } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-border bg-secondary/40 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg bg-[#E23744] grid place-items-center text-white font-heading font-bold">z</div>
            <span className="font-heading font-bold text-lg">zomato</span>
          </div>
          <p className="text-sm text-muted-foreground">Discover the best food &amp; drinks in your city.</p>
        </div>
        <div>
          <h4 className="font-heading font-semibold mb-3 text-sm">Company</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/" className="hover:text-foreground">About</Link></li>
            <li><Link to="/" className="hover:text-foreground">Careers</Link></li>
            <li><Link to="/" className="hover:text-foreground">Press</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-heading font-semibold mb-3 text-sm">For You</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/restaurants" className="hover:text-foreground">Restaurants</Link></li>
            <li><Link to="/orders" className="hover:text-foreground">Orders</Link></li>
            <li><Link to="/wishlist" className="hover:text-foreground">Wishlist</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-heading font-semibold mb-3 text-sm">Social</h4>
          <div className="flex gap-3">
            <a href="#" aria-label="instagram" className="w-9 h-9 grid place-items-center rounded-lg bg-background border border-border hover:border-[#E23744] transition"><Instagram className="w-4 h-4" /></a>
            <a href="#" aria-label="twitter" className="w-9 h-9 grid place-items-center rounded-lg bg-background border border-border hover:border-[#E23744] transition"><Twitter className="w-4 h-4" /></a>
            <a href="#" aria-label="facebook" className="w-9 h-9 grid place-items-center rounded-lg bg-background border border-border hover:border-[#E23744] transition"><Facebook className="w-4 h-4" /></a>
          </div>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
          <span>© 2026 Zomato Clone — built for demo purposes.</span>
          <span>Made with appetite.</span>
        </div>
      </div>
    </footer>
  );
}

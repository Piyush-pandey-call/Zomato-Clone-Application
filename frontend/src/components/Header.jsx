import { Link, useNavigate } from "react-router-dom";
import { ShoppingBag, Search, Sun, Moon, User, LogOut, ChevronDown, MapPin, Heart, Package, LayoutDashboard, ShieldCheck, Bike } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useCart } from "@/contexts/CartContext";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export default function Header() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  const roleHome = {
    admin: "/admin",
    restaurant_owner: "/owner",
    delivery_agent: "/delivery",
  }[user?.role];

  return (
    <header className="sticky top-0 z-50 backdrop-blur-xl bg-background/80 border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-4">
        <Link to="/" className="flex items-center gap-2" data-testid="logo-link">
          <div className="w-9 h-9 rounded-xl bg-[#E23744] grid place-items-center text-white font-heading font-bold text-lg">z</div>
          <span className="font-heading font-bold text-xl tracking-tight hidden sm:inline">zomato</span>
        </Link>

        <button
          data-testid="location-pill"
          className="hidden md:flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg hover:bg-secondary transition"
        >
          <MapPin className="w-4 h-4 text-[#E23744]" />
          <span>Bangalore</span>
          <ChevronDown className="w-3.5 h-3.5 opacity-60" />
        </button>

        <div className="flex-1" />

        <nav className="hidden md:flex items-center gap-1">
          <Link to="/restaurants" data-testid="nav-restaurants" className="px-3 py-2 text-sm font-medium hover:text-[#E23744] transition">Restaurants</Link>
          {user && (
            <Link to="/orders" data-testid="nav-orders" className="px-3 py-2 text-sm font-medium hover:text-[#E23744] transition">Orders</Link>
          )}
        </nav>

        <button
          onClick={toggle}
          aria-label="Toggle theme"
          data-testid="theme-toggle"
          className="w-10 h-10 grid place-items-center rounded-lg hover:bg-secondary transition"
        >
          {theme === "dark" ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4 h-4" />}
        </button>

        <Link
          to="/cart"
          data-testid="cart-link"
          className="relative w-10 h-10 grid place-items-center rounded-lg hover:bg-secondary transition"
          aria-label="Cart"
        >
          <ShoppingBag className="w-5 h-5" />
          {itemCount > 0 && (
            <span data-testid="cart-count" className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#E23744] text-white text-[11px] font-bold grid place-items-center">
              {itemCount}
            </span>
          )}
        </Link>

        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button data-testid="user-menu-trigger" className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-secondary transition">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#E23744] to-[#FF6B6B] grid place-items-center text-white text-sm font-bold">
                  {user.name?.[0]?.toUpperCase() || "U"}
                </div>
                <ChevronDown className="w-3.5 h-3.5 opacity-60 hidden sm:inline" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="font-semibold">{user.name}</div>
                <div className="text-xs text-muted-foreground capitalize">{user.role.replace("_"," ")}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/profile")} data-testid="menu-profile">
                <User className="w-4 h-4 mr-2" /> Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/orders")} data-testid="menu-orders">
                <Package className="w-4 h-4 mr-2" /> Orders
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate("/wishlist")} data-testid="menu-wishlist">
                <Heart className="w-4 h-4 mr-2" /> Wishlist
              </DropdownMenuItem>
              {roleHome && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate(roleHome)} data-testid="menu-dashboard">
                    {user.role === "admin" ? <ShieldCheck className="w-4 h-4 mr-2" /> :
                     user.role === "delivery_agent" ? <Bike className="w-4 h-4 mr-2" /> :
                     <LayoutDashboard className="w-4 h-4 mr-2" />}
                    Dashboard
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={async () => { await logout(); navigate("/"); }} data-testid="menu-logout">
                <LogOut className="w-4 h-4 mr-2" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" data-testid="header-login-btn">
              <Link to="/login">Log in</Link>
            </Button>
            <Button asChild size="sm" className="bg-[#E23744] hover:bg-[#C92A36]" data-testid="header-signup-btn">
              <Link to="/register">Sign up</Link>
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}

import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] grid place-items-center text-center px-6">
      <div>
        <h1 className="font-heading text-7xl font-bold brand-text">404</h1>
        <p className="mt-2 text-muted-foreground">Looks like this dish is off the menu.</p>
        <Button asChild className="mt-6 bg-[#E23744] hover:bg-[#C92A36]">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}

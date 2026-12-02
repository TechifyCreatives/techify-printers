import { ReactNode, useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingCart,
  Users,
  LogOut,
  Menu,
  Wrench,
  Image as ImageIcon,
  Sparkles,
  Smartphone,
  Megaphone,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandLogo } from "@/components/BrandLogo";

interface AdminLayoutProps {
  children: ReactNode;
}

export const AdminLayout = ({ children }: AdminLayoutProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  const checkAdminAccess = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      navigate("/auth");
      return;
    }

    setUser(session.user);

    const { data: roleData, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", session.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (roleError) {
      toast.error("We could not verify your admin access. Please sign in again.");
      navigate("/auth");
      return;
    }

    if (!roleData) {
      toast.error("Access denied. Admin privileges required.");
      navigate("/");
      return;
    }

    setIsAdmin(true);
    setLoading(false);
  }, [navigate]);

  useEffect(() => {
    checkAdminAccess();
  }, [checkAdminAccess]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast.success("Logged out successfully");
    navigate("/auth");
  };

  const menuItems = [
    { icon: LayoutDashboard, label: "Dashboard", path: "/admin" },
    { icon: Package, label: "Products", path: "/admin/products" },
    { icon: FolderTree, label: "Categories", path: "/admin/categories" },
    { icon: FolderTree, label: "Brands", path: "/admin/brands" },
    { icon: ShoppingCart, label: "Orders", path: "/admin/orders" },
    { icon: Search, label: "Search Insights", path: "/admin/search-insights" },
    { icon: Wrench, label: "Repair Requests", path: "/admin/repair-requests" },
    { icon: Sparkles, label: "Hero Slides", path: "/admin/hero-slides" },
    { icon: ImageIcon, label: "Banners", path: "/admin/banners" },
    { icon: Megaphone, label: "Announcements", path: "/admin/announcements" },
    { icon: Users, label: "Users", path: "/admin/users" },
    { icon: Users, label: "Create Admin", path: "/admin/create-admin" },
    { icon: Smartphone, label: "M-Pesa Test", path: "/admin/mpesa-test" },
  ];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-6 border-b flex items-center justify-between">
        <Link to="/admin" className="flex items-center gap-2">
          <BrandLogo imageClassName="h-11 max-w-[9.5rem]" loading="lazy" />
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Admin
          </span>
        </Link>
        <div className="hidden lg:block">
          <ThemeToggle />
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {menuItems.map((item) => (
          <Link key={item.path} to={item.path}>
            <Button
              variant={location.pathname === item.path ? "default" : "ghost"}
              className="w-full justify-start"
              aria-current={location.pathname === item.path ? "page" : undefined}
            >
              <item.icon className="mr-2 h-4 w-4" />
              {item.label}
            </Button>
          </Link>
        ))}
      </nav>

      <div className="p-4 border-t">
        <Button
          variant="ghost"
          className="w-full justify-start"
          onClick={handleLogout}
        >
          <LogOut className="mr-2 h-4 w-4" />
          Logout
        </Button>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile Menu */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-background border-b p-4 flex items-center justify-between">
        <Link to="/admin" className="flex items-center gap-2">
          <BrandLogo imageClassName="h-10 max-w-[8.5rem]" loading="lazy" />
          <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
            Admin
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64">
              <SidebarContent />
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[240px_1fr] min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block border-r bg-muted/10">
          <SidebarContent />
        </aside>

        {/* Main Content */}
        <main className="p-6 lg:p-8 mt-16 lg:mt-0">{children}</main>
      </div>
    </div>
  );
};

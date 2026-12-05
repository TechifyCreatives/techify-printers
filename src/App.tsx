import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { CartAddedPopup } from "@/components/CartAddedPopup";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState, lazy, Suspense } from "react";
import { supabase } from "@/integrations/supabase/client";
import { InstallPWA } from "@/components/InstallPWA";
import { ScrollToTop } from "@/components/ScrollToTop";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { BottomNav } from "@/components/BottomNav";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

// Eagerly load critical routes
import Index from "./pages/Index";
import Products from "./pages/Products";

// Lazy load non-critical routes
const Cart = lazy(() => import("./pages/Cart"));
const Auth = lazy(() => import("./pages/Auth"));
const Checkout = lazy(() => import("./pages/Checkout"));
const Profile = lazy(() => import("./pages/Profile"));
const Orders = lazy(() => import("./pages/Orders"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminProducts = lazy(() => import("./pages/admin/Products"));
const AdminCategories = lazy(() => import("./pages/admin/Categories"));
const AdminOrders = lazy(() => import("./pages/admin/Orders"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const CreateAdmin = lazy(() => import("./pages/admin/CreateAdmin"));
const AdminBrands = lazy(() => import("./pages/admin/Brands"));
const AdminRepairRequests = lazy(() => import("./pages/admin/RepairRequests"));
const AdminBanners = lazy(() => import("./pages/admin/Banners"));
const AdminHeroSlides = lazy(() => import("./pages/admin/HeroSlides"));
const AdminMpesaTest = lazy(() => import("./pages/admin/MpesaTest"));
const AdminAnnouncements = lazy(() => import("./pages/admin/Announcements"));
const AdminSearchInsights = lazy(() => import("./pages/admin/SearchInsights"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const AboutUs = lazy(() => import("./pages/AboutUs"));
const TermsConditions = lazy(() => import("./pages/policies/TermsConditions"));
const PrivacyPolicy = lazy(() => import("./pages/policies/PrivacyPolicy"));
const ReturnPolicy = lazy(() => import("./pages/policies/ReturnPolicy"));
const ShippingPolicy = lazy(() => import("./pages/policies/ShippingPolicy"));
const Repairs = lazy(() => import("./pages/Repairs"));
const Help = lazy(() => import("./pages/Help"));
const CountyLanding = lazy(() => import("./pages/CountyLanding"));

const LazyFallback = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 1,
    },
  },
});

const SERVICE_WORKER_RESET_KEY = "techify-sw-reset-v1";

const ServiceWorkerReset = () => {
  useEffect(() => {
    // This is a website, not an installable app: stop the browser "Install app" prompt.
    const blockInstallPrompt = (event: Event) => event.preventDefault();
    window.addEventListener("beforeinstallprompt", blockInstallPrompt);

    if (typeof window === "undefined") {
      return;
    }

    if (!("serviceWorker" in navigator)) {
      return;
    }

    if (window.sessionStorage.getItem(SERVICE_WORKER_RESET_KEY) === "done") {
      return;
    }

    const resetServiceWorkerState = async () => {
      try {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((registration) => registration.unregister()));

        if ("caches" in window) {
          const cacheKeys = await window.caches.keys();
          await Promise.all(cacheKeys.map((cacheKey) => window.caches.delete(cacheKey)));
        }
      } catch (error) {
        console.error("Failed to reset service worker state:", error);
      } finally {
        window.sessionStorage.setItem(SERVICE_WORKER_RESET_KEY, "done");
      }
    };

    void resetServiceWorkerState();
  }, []);

  return null;
};

// Protected Route Component for Admin
const ProtectedAdminRoute = ({ children }: { children: React.ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          setIsAuthenticated(false);
          setIsAdmin(false);
          return;
        }

        setIsAuthenticated(true);

        // Check if user has admin role using the has_role function
        const { data: hasAdminRole, error } = await supabase.rpc("has_role", {
          _role: "admin",
          _user_id: session.user.id,
        });

        if (error) {
          console.error("Error checking admin role:", error);
          setIsAdmin(false);
          return;
        }

        setIsAdmin(hasAdminRole || false);
      } catch (error) {
        console.error("Auth check error:", error);
        setIsAuthenticated(false);
        setIsAdmin(false);
      }
    };

    checkAuth();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setIsAuthenticated(false);
        setIsAdmin(false);
      } else {
        checkAuth();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Loading state
  if (isAuthenticated === null || isAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Not authenticated - redirect to login
  if (!isAuthenticated) {
    return <Navigate to="/auth?redirect=/admin" replace />;
  }

  // Not admin - redirect to home with message
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-muted-foreground mb-4">
            You don&apos;t have permission to access this page.
          </p>
          <Navigate to="/" replace />
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

// Protected Route for authenticated users (checkout, orders, profile, wishlist)
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setIsAuthenticated(!!session);
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(!!session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (isAuthenticated === null) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
};

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <ServiceWorkerReset />
          <Analytics />
          <SpeedInsights />
          <ScrollToTop />
          <InstallPWA />
          <BottomNav />
          <Toaster />
          <CartAddedPopup />
          <Sonner />
          <Suspense fallback={<LazyFallback />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Index />} />
              <Route path="/products" element={<Products />} />
              <Route path="/category/:slug" element={<Products />} />
              <Route path="/products/:id" element={<ProductDetail />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/about-us" element={<AboutUs />} />
              <Route
                path="/policies/terms-conditions"
                element={<TermsConditions />}
              />
              <Route
                path="/policies/privacy-policy"
                element={<PrivacyPolicy />}
              />
              <Route
                path="/policies/return-policy"
                element={<ReturnPolicy />}
              />
              <Route
                path="/policies/shipping-policy"
                element={<ShippingPolicy />}
              />
              <Route path="/repairs" element={<Repairs />} />
              <Route path="/help" element={<Help />} />
                <Route path="/printing-in/:county" element={<CountyLanding />} />

              {/* Protected User Routes */}
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders"
                element={
                  <ProtectedRoute>
                    <Orders />
                  </ProtectedRoute>
                }
              />
              <Route path="/checkout" element={<Checkout />} />
              <Route
                path="/wishlist"
                element={
                  <ProtectedRoute>
                    <Wishlist />
                  </ProtectedRoute>
                }
              />

              {/* Protected Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedAdminRoute>
                    <AdminDashboard />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/products"
                element={
                  <ProtectedAdminRoute>
                    <AdminProducts />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/categories"
                element={
                  <ProtectedAdminRoute>
                    <AdminCategories />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/brands"
                element={
                  <ProtectedAdminRoute>
                    <AdminBrands />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/orders"
                element={
                  <ProtectedAdminRoute>
                    <AdminOrders />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedAdminRoute>
                    <AdminUsers />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/create-admin"
                element={
                  <ProtectedAdminRoute>
                    <CreateAdmin />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/repair-requests"
                element={
                  <ProtectedAdminRoute>
                    <AdminRepairRequests />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/banners"
                element={
                  <ProtectedAdminRoute>
                    <AdminBanners />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/hero-slides"
                element={
                  <ProtectedAdminRoute>
                    <AdminHeroSlides />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/mpesa-test"
                element={
                  <ProtectedAdminRoute>
                    <AdminMpesaTest />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="/admin/announcements"
                element={
                  <ProtectedAdminRoute>
                    <AdminAnnouncements />
                  </ProtectedAdminRoute>
                }
              />

              <Route
                path="/admin/search-insights"
                element={
                  <ProtectedAdminRoute>
                    <AdminSearchInsights />
                  </ProtectedAdminRoute>
                }
              />

              {/* Catch-all route - MUST be last */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;

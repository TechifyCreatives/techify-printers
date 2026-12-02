import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Minus,
  Plus,
  ShoppingCart,
  Heart,
  Share2,
  Truck,
  Shield,
  Star,
  RefreshCcw,
  CheckCircle2,
  Award,
  ChevronRight,
  MapPin,
  Zap,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useCart } from "@/hooks/useCart";
import { toast } from "sonner";
import { SEO } from "@/components/SEO";
import { ProductVariantSelector } from "@/components/product/ProductVariantSelector";
import { CustomersAlsoViewed } from "@/components/product/CustomersAlsoViewed";
import { PrintOrderPanel } from "@/components/product/PrintOrderPanel";
import { PRODUCT_GRID_CLASS, ProductCard } from "@/components/ProductCard";
import { ImageZoom } from "@/components/product/ImageZoom";
import { useWishlist } from "@/hooks/useWishlist";
import { ProductConditionBadge } from "@/components/ProductConditionBadge";
import { formatProductCondition, getCategoryPath } from "@/lib/catalog";
import { buildProductSchema, buildBreadcrumbSchema } from "@/lib/seo";

type ProductSpecificationEntry = {
  key: string;
  value: string;
};

type DBProduct = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number | null;
  discount_price: number | null;
  images: string[] | null;
  featured: boolean | null;
  category_id: string | null;
  brand: string | null;
  created_at: string | null;
  updated_at: string | null;
  condition: string | null;
  sku: string | null;
  tags: string[] | null;
  model_name: string | null;
  key_features: string[] | null;
  specifications: ProductSpecificationEntry[] | Record<string, string> | null;
  color: string | null;
  warranty_info: string | null;
};

type SupabaseProduct = DBProduct & {
  sku?: string | null;
  tags?: string[] | null;
  model_name?: string | null;
  key_features?: string[] | null;
  specifications?: ProductSpecificationEntry[] | Record<string, string> | null;
  color?: string | null;
  warranty_info?: string | null;
  condition?: string | null;
};

type RelatedProduct = {
  condition: string | null;
  id: string;
  name: string;
  price: number;
  discount_price: number | null;
  images: string[] | null;
  brand: string | null;
};

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const [product, setProduct] = useState<DBProduct | null>(null);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [categorySlug, setCategorySlug] = useState<string | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<RelatedProduct[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const { toggle: toggleWishlist, isWishlisted } = useWishlist();
  const [variantPriceAdjustment, setVariantPriceAdjustment] = useState(0);
  const [variantStock, setVariantStock] = useState<number | null>(null);
  const [selectedVariants, setSelectedVariants] = useState<
    Record<string, string>
  >({});
  const [selectedVariantSku, setSelectedVariantSku] = useState<string | null>(
    null,
  );

  const fetchProductData = useCallback(async () => {
    if (!id) {
      navigate("/products");
      return;
    }

    setLoading(true);

    try {
      const { data: productData, error: productError } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (productError || !productData) {
        console.error("Product not found:", productError);
        navigate("/products");
        return;
      }

      const typedProduct: DBProduct = {
        id: productData.id,
        name: productData.name,
        description: productData.description ?? null,
        price: productData.price,
        stock: productData.stock ?? null,
        discount_price: productData.discount_price ?? null,
        images: productData.images ?? null,
        featured: productData.featured ?? null,
        category_id: productData.category_id ?? null,
        brand: productData.brand ?? null,
        created_at: productData.created_at ?? null,
        updated_at: productData.updated_at ?? null,
        condition: (productData as SupabaseProduct).condition ?? null,
        sku: (productData as SupabaseProduct).sku ?? null,
        tags: (productData as SupabaseProduct).tags ?? null,
        model_name: (productData as SupabaseProduct).model_name ?? null,
        key_features: (productData as SupabaseProduct).key_features ?? null,
        specifications: (productData as SupabaseProduct).specifications ?? null,
        color: (productData as SupabaseProduct).color ?? null,
        warranty_info: (productData as SupabaseProduct).warranty_info ?? null,
      };

      setProduct(typedProduct);
      setCategoryName(null);
      setCategorySlug(null);
      setRelatedProducts([]);

      if (typedProduct.category_id) {
        const catId = typedProduct.category_id;
        const [catRes, relatedRes] = await Promise.all([
          supabase
            .from("categories")
            .select("name, slug")
            .eq("id", catId)
            .maybeSingle(),
          supabase
            .from("products")
            .select(
              "id, name, price, discount_price, images, brand, condition",
            )
            .eq("category_id", catId)
            .neq("id", id)
            .limit(6),
        ]);

        if (!catRes.error && catRes.data) {
          setCategoryName(catRes.data.name);
          setCategorySlug(catRes.data.slug ?? null);
        }

        if (!relatedRes.error && relatedRes.data) {
          setRelatedProducts(relatedRes.data as RelatedProduct[]);
        }
      } else {
        setCategoryName(null);
        setRelatedProducts([]);
      }
    } catch (error) {
      console.error("Error fetching product data:", error);
      navigate("/products");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchProductData();
  }, [fetchProductData]);

  useEffect(() => {
    if (!id) {
      return;
    }

    const channel = supabase
      .channel(`product-detail-live-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products", filter: `id=eq.${id}` },
        () => {
          fetchProductData();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "product_variants",
          filter: `product_id=eq.${id}`,
        },
        () => {
          fetchProductData();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchProductData, id]);

  const handleVariantChange = useCallback(
    (
      priceAdjustment: number,
      stockOverride: number | null,
      variants: Record<string, string>,
      sku?: string,
    ) => {
      setVariantPriceAdjustment(priceAdjustment);
      setVariantStock(stockOverride);
      setSelectedVariants(variants);
      setSelectedVariantSku(sku || null);
    },
    [],
  );

  const handleVariantImageChange = useCallback(
    (imageUrl: string) => {
      const images = product?.images || [];
      const index = images.findIndex((img) => img === imageUrl);
      if (index >= 0) {
        setSelectedImageIndex(index);
      }
    },
    [product?.images],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <div className="aspect-square bg-muted animate-pulse rounded-lg" />
            </div>
            <div className="order-3 lg:order-none lg:col-span-4 space-y-4">
              <div className="h-8 bg-muted animate-pulse rounded w-3/4" />
              <div className="h-4 bg-muted animate-pulse rounded w-1/2" />
              <div className="h-10 bg-muted animate-pulse rounded w-1/3" />
            </div>
            <div className="lg:col-span-3">
              <div className="h-64 bg-muted animate-pulse rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const images = product.images || [];
  const basePrice = product.discount_price ?? product.price;
  const finalPrice = basePrice + variantPriceAdjustment;
  const hasDiscount =
    product.discount_price !== null && product.discount_price < product.price;
  const discountPercent = hasDiscount
    ? Math.round(
      ((product.price - product.discount_price!) / product.price) * 100,
    )
    : 0;
  const finalStock = variantStock !== null ? variantStock : product.stock || 0;
  const keyFeatures = product.key_features || [];
  const specificationEntries = Array.isArray(product.specifications)
    ? product.specifications
    : Object.entries(product.specifications || {}).map(([key, value]) => ({
        key,
        value,
      }));
  const productCondition = formatProductCondition(product.condition);

  const handleAddToCart = () => {
    addItem({
      id: product.id,
      sku: selectedVariantSku || undefined,
      name: product.name,
      price: finalPrice,
      image: images[selectedImageIndex] || images[0],
      quantity: quantity,
      variantAttributes: selectedVariants,
    });
  };

  const handleBuyNow = () => {
    addItem({
      id: product.id,
      sku: selectedVariantSku || undefined,
      name: product.name,
      price: finalPrice,
      image: images[selectedImageIndex] || images[0],
      quantity: quantity,
      variantAttributes: selectedVariants,
    });
    navigate("/checkout");
  };

  const productUrl = `https://www.techifystore.africa/products/${product.id}`;
  const variantSummary = Object.entries(selectedVariants || {})
    .filter(([, value]) => Boolean(value))
    .map(([key, value]) => `${key}: ${value}`)
    .join(", ");
  const whatsappOrderMessage = [
    "Hello Techify, I would like to order:",
    `${product.name}`,
    variantSummary ? `Options: ${variantSummary}` : null,
    `Quantity: ${quantity}`,
    `Price: KSh ${finalPrice.toLocaleString()}`,
    productUrl,
  ]
    .filter(Boolean)
    .join("\n");
  const whatsappOrderUrl = `${SUPPORT_WHATSAPP_URL}?text=${encodeURIComponent(whatsappOrderMessage)}`;

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: product.name,
          text: (product.description || "").substring(0, 100) + "...",
          url: productUrl,
        });
      } else {
        await navigator.clipboard.writeText(productUrl);
        toast.success("Link copied to clipboard!");
      }
    } catch (err) {
      console.warn("Share failed:", err);
    }
  };

  const handleToggleWishlist = () => {
    if (product) toggleWishlist(product.id);
  };

  const productWishlisted = product ? isWishlisted(product.id) : false;

  // Calculate delivery date (3-5 business days from now)
  const deliveryDate = new Date();
  deliveryDate.setDate(deliveryDate.getDate() + 4);
  const deliveryDateStr = deliveryDate.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={`${product.name} Price in Kenya`}
        description={`${product.name} price in Kenya: KSh ${Number(product.discount_price || product.price).toLocaleString()}. ${
          product.description
            ? product.description.replace(/\s+/g, " ").slice(0, 110).trim() + "..."
            : "Genuine, tested and with warranty."
        } Pay with M-Pesa, delivery to all 47 counties.`}
        keywords={`${product.name} price in Kenya, buy ${product.name} Nairobi, ${product.brand ? `${product.brand} laptops Kenya, ${product.brand} price in Kenya, ` : ""}Techify Printers Africa`}
        ogImage={product.images?.[0]}
        ogType="product"
        canonical={`https://www.techifystore.africa/products/${product.id}`}
        jsonLd={[
          buildProductSchema({
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price,
            discountPrice: product.discount_price,
            images: product.images,
            brand: product.brand,
            sku: product.sku,
            condition: product.condition,
            stock: product.stock,
            categoryName: categoryName || undefined,
            categorySlug: categorySlug || undefined,
          }),
          buildBreadcrumbSchema([
            { name: "Home", url: "/" },
            { name: "Products", url: "/products" },
            ...(categoryName && categorySlug
              ? [{ name: categoryName, url: `/category/${categorySlug}` }]
              : []),
            { name: product.name, url: `/products/${product.id}` },
          ]),
        ]}
      />
      <Navbar />

      <div className="container mx-auto px-4 py-4">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4 flex-wrap">
          <button
            onClick={() => navigate("/")}
            className="hover:text-primary hover:underline"
          >
            Home
          </button>
          <ChevronRight className="h-3 w-3" />
          <button
            onClick={() => navigate("/products")}
            className="hover:text-primary hover:underline"
          >
            Products
          </button>
          {categoryName && (
            <>
              <ChevronRight className="h-3 w-3" />
              <button
                onClick={() =>
                  navigate(getCategoryPath(categoryName))
                }
                className="hover:text-primary hover:underline"
              >
                {categoryName}
              </button>
            </>
          )}
          {product.brand && (
            <>
              <ChevronRight className="h-3 w-3" />
              <button
                onClick={() =>
                  navigate(`/products?brand=${encodeURIComponent(product.brand)}`)
                }
                className="hover:text-primary hover:underline"
              >
                {product.brand}
              </button>
            </>
          )}
        </div>

        {/* Main Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
          {/* Left Column - Image Gallery */}
          <div className="lg:col-span-5">
            <div className="sticky top-4">
              <div className="flex gap-3">
                {/* Thumbnail Strip */}
                {images.length > 1 && (
                  <div className="flex flex-col gap-2 w-16">
                    {images.map((image, index) => (
                      <button
                        type="button"
                        key={index}
                        onClick={() => setSelectedImageIndex(index)}
                        onMouseEnter={() => setSelectedImageIndex(index)}
                        className={`aspect-square rounded border-2 transition-all bg-muted p-1 ${selectedImageIndex === index
                          ? "border-primary"
                          : "border-border hover:border-primary/50"
                          }`}
                      >
                        <img
                          src={image}
                          alt=""
                          className="w-full h-full object-contain"
                          loading="lazy"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Main Image */}
                <div className="flex-1">
                  <Card className="overflow-hidden aspect-square bg-muted flex items-center justify-center p-4 relative">
                    {images[selectedImageIndex] ? (
                      <ImageZoom
                        src={images[selectedImageIndex]}
                        alt={product.name}
                        className="w-full h-full"
                      />
                    ) : (
                      <div className="text-muted-foreground text-6xl">📱</div>
                    )}
                    {hasDiscount && (
                      <Badge
                        variant="destructive"
                        className="absolute top-3 left-3 text-sm px-2 py-1 z-10"
                      >
                        -{discountPercent}%
                      </Badge>
                    )}
                    {product.featured && (
                      <Badge className="absolute top-3 right-3 bg-amber-500 hover:bg-amber-600 text-xs z-10">
                        <Award className="h-3 w-3 mr-1" /> Bestseller
                      </Badge>
                    )}
                  </Card>
                </div>
              </div>

              {/* Action buttons below image */}
              <div className="flex gap-2 mt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleToggleWishlist}
                >
                  <Heart
                    className={`h-4 w-4 mr-2 ${productWishlisted ? "fill-red-500 text-red-500" : ""}`}
                  />
                  {productWishlisted ? "Wishlisted" : "Add to Wishlist"}
                </Button>
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleShare}
                >
                  <Share2 className="h-4 w-4 mr-2" />
                  Share
                </Button>
              </div>
            </div>
          </div>

          {/* Middle Column - Product Info */}
          <div className="lg:col-span-4 space-y-4">
            {/* Brand Link */}
            {product.brand && (
              <button
                onClick={() =>
                  navigate(`/products?brand=${encodeURIComponent(product.brand)}`)
                }
                className="text-sm text-primary hover:underline hover:text-primary/80"
              >
                Visit the {product.brand} Store
              </button>
            )}

            {/* Product Title */}
            <h1 className="text-xl lg:text-2xl font-medium leading-tight">
              {product.name}
            </h1>
            <ProductConditionBadge condition={product.condition} />

            {/* Model, Color & SKU */}
            {(product.model_name || product.color || product.sku) && (
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {product.model_name && <span>Model: <span className="text-foreground font-medium">{product.model_name}</span></span>}
                {product.color && <span>Color: <span className="text-foreground font-medium">{product.color}</span></span>}
                {product.sku && <span>SKU: <span className="text-foreground font-medium">{product.sku}</span></span>}
              </div>
            )}

            {/* Tags */}
            {product.tags && product.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {product.tags.map((tag: string) => (
                  <Badge key={tag} variant="secondary" className="text-[10px] uppercase font-bold tracking-wider px-2 py-0">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            <Separator />

            {/* Price Section */}
            <div className="space-y-1">
              {hasDiscount && (
                <div className="flex items-center gap-2">
                  <Badge variant="destructive" className="text-xs">
                    {discountPercent}% off
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    Limited time deal
                  </span>
                </div>
              )}
              <div className="flex items-baseline gap-2">
                <span className="text-sm text-muted-foreground">KSh</span>
                <span className="text-3xl font-medium">
                  {finalPrice.toLocaleString()}
                </span>
              </div>
              {hasDiscount && (
                <div className="text-sm text-muted-foreground">
                  Was:{" "}
                  <span className="line-through">
                    KSh {product.price.toLocaleString()}
                  </span>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Inclusive of all taxes
              </p>
            </div>

            <Separator />

            {/* Product Variants Selector */}
            <ProductVariantSelector
              productId={product.id}
              basePrice={basePrice}
              baseStock={product.stock || 0}
              onVariantChange={handleVariantChange}
              onImageChange={handleVariantImageChange}
            />

            {/* Print order configurator */}
            <PrintOrderPanel product={product} />

            <Separator />

            {/* Key Features */}
            {keyFeatures.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-semibold text-base">Key Features</h3>
                <ul className="space-y-2">
                  {keyFeatures.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm">
                      <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}


          </div>

          {/* Right Column - Buy Box */}
          <div className="order-2 lg:order-none lg:col-span-3">
            <Card className="p-4 space-y-4 sticky top-4 border-2">
              {/* Price in Buy Box */}
              <div className="flex items-baseline gap-1">
                <span className="text-sm">KSh</span>
                <span className="text-2xl font-semibold">
                  {finalPrice.toLocaleString()}
                </span>
              </div>

              {/* Delivery Info */}
              <div className="space-y-2 text-sm">
                <div className="flex items-start gap-2">
                  <Truck className="h-4 w-4 mt-0.5 text-primary flex-shrink-0" />
                  <div>
                    <span className="font-medium">
                      Estimated delivery by{" "}
                      <span className="font-semibold">{deliveryDateStr}</span>
                    </span>
                    <p className="text-muted-foreground text-xs">
                      Charges apply based on location. To be advised upon order
                      confirmation.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  <span className="text-primary hover:underline cursor-pointer">
                    Delivery details are confirmed at checkout
                  </span>
                </div>
              </div>

              <Separator />

              {/* Stock Status */}
              <div>
                {finalStock > 10 ? (
                  <span className="text-lg text-green-600 font-medium">
                    In Stock
                  </span>
                ) : finalStock > 0 ? (
                  <span className="text-lg text-amber-600 font-medium">
                    Only {finalStock} left in stock - order soon
                  </span>
                ) : (
                  <span className="text-lg text-red-600 font-medium">
                    Out of Stock
                  </span>
                )}
              </div>

              {/* Quantity Selector */}
              {finalStock > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm">Qty:</span>
                  <div className="flex items-center border rounded">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      disabled={quantity <= 1}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center text-sm">{quantity}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2"
                      onClick={() =>
                        setQuantity(Math.min(finalStock, quantity + 1))
                      }
                      disabled={quantity >= finalStock}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="space-y-2">
                <Button
                  className="w-full rounded-full"
                  onClick={handleAddToCart}
                  disabled={finalStock === 0}
                >
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Add to Cart
                </Button>
                <div className="flex gap-2">
                  <Button
                    asChild
                    className="flex-1 rounded-full bg-[#25D366] text-white hover:bg-[#1ebe5b]"
                  >
                    <a
                      href={whatsappOrderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Order ${product.name} on WhatsApp`}
                    >
                      <WhatsAppIcon className="mr-2 h-5 w-5" />
                      Order with WhatsApp
                    </a>
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0 rounded-full"
                    onClick={handleShare}
                    aria-label="Share this product"
                    title="Share"
                  >
                    <Share2 className="h-4 w-4" />
                  </Button>
                </div>
                <Button
                  variant="secondary"
                  className="w-full rounded-full bg-amber-400 hover:bg-amber-500 text-black"
                  onClick={handleBuyNow}
                  disabled={finalStock === 0}
                >
                  <Zap className="mr-2 h-4 w-4" />
                  Buy Now
                </Button>
              </div>

              <Separator />

              {/* Seller Info */}
              <div className="text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sold by</span>
                  <span className="text-primary hover:underline cursor-pointer">
                    Techify Printers
                  </span>
                </div>
              </div>

              {/* Warranty */}
              {product.warranty_info && (
                <>
                  <Separator />
                  <div className="flex items-center gap-2 text-sm">
                    <Shield className="h-4 w-4 text-primary" />
                    <span>{product.warranty_info}</span>
                  </div>
                </>
              )}

              {/* Trust Badges */}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="flex flex-col items-center text-center">
                  <RefreshCcw className="h-5 w-5 text-muted-foreground mb-1" />
                  <span className="text-xs text-muted-foreground">
                    Free design proof
                  </span>
                </div>
                <div className="flex flex-col items-center text-center">
                  <Shield className="h-5 w-5 text-muted-foreground mb-1" />
                  <span className="text-xs text-muted-foreground">
                    Secure Payment
                  </span>
                </div>
                <div className="flex flex-col items-center text-center">
                  <CheckCircle2 className="h-5 w-5 text-muted-foreground mb-1" />
                  <span className="text-xs text-muted-foreground">
                    Trusted printer
                  </span>
                </div>
              </div>
            </Card>
          </div>
        </div>

        {/* Product Details Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          {/* Technical Specifications */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4">Print specifications</h2>
            <div className="space-y-0">
              <div className="grid grid-cols-2 py-3 border-b">
                <span className="font-medium text-muted-foreground">Brand</span>
                <span>{product.brand || "N/A"}</span>
              </div>
              {product.model_name && (
                <div className="grid grid-cols-2 py-3 border-b">
                  <span className="font-medium text-muted-foreground">
                    Model Name
                  </span>
                  <span>{product.model_name}</span>
                </div>
              )}
              {product.color && (
                <div className="grid grid-cols-2 py-3 border-b">
                  <span className="font-medium text-muted-foreground">
                    Color
                  </span>
                  <span>{product.color}</span>
                </div>
              )}
              <div className="grid grid-cols-2 py-3 border-b">
                <span className="font-medium text-muted-foreground">
                  Category
                </span>
                <span>{categoryName || "N/A"}</span>
              </div>
              {/* Dynamic Specifications */}
              {specificationEntries.length > 0 && (
                <>
                  {specificationEntries.map((specification, index) => (
                    <div key={`${specification.key}-${index}`} className="grid grid-cols-2 py-3 border-b">
                      <span className="font-medium text-muted-foreground">{specification.key}</span>
                      <span>{specification.value}</span>
                    </div>
                  ))}
                </>
              )}
              {product.warranty_info && (
                <div className="grid grid-cols-2 py-3 border-b">
                  <span className="font-medium text-muted-foreground">Warranty</span>
                  <span>{product.warranty_info}</span>
                </div>
              )}
              <div className="grid grid-cols-2 py-3 border-b">
                <span className="font-medium text-muted-foreground">
                  Condition
                </span>
                <span>{productCondition}</span>
              </div>
              <div className="grid grid-cols-2 py-3">
                <span className="font-medium text-muted-foreground">
                  Availability
                </span>
                <span>
                  {finalStock > 0 ? `${finalStock} in stock` : "Out of stock"}
                </span>
              </div>
            </div>
          </Card>

          {/* Product Description */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4">Product Description</h2>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <p className="text-muted-foreground whitespace-pre-line">
                {product.description ||
                  "No detailed description available for this product."}
              </p>
            </div>

            {/* Key Features List */}
            {keyFeatures.length > 0 && (
              <div className="mt-6">
                <h3 className="font-semibold mb-3">Key Features</h3>
                <ul className="space-y-2">
                  {keyFeatures.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>

        {/* Customers Also Viewed */}
        <CustomersAlsoViewed
          productId={product.id}
          categoryId={product.category_id}
          brand={product.brand}
        />

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mb-12">
            <h2 className="text-xl font-semibold mb-4">
              Products related to this item
            </h2>
            <div className={PRODUCT_GRID_CLASS}>
              {relatedProducts.slice(0, 8).map((relProduct) => (
                <ProductCard
                  key={relProduct.id}
                  product={relProduct}
                  onAddToCart={(item) =>
                    addItem({ id: item.id, name: item.name, price: item.discount_price || item.price, image: item.images?.[0] })
                  }
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mobile quick buy bar: always visible so customers never scroll to buy */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t bg-background/95 px-3 py-2 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-muted-foreground">{product.name}</p>
            <p className="text-base font-bold leading-tight">KSh {finalPrice.toLocaleString()}</p>
          </div>
          <Button size="sm" className="h-10 rounded-lg px-3" onClick={handleAddToCart} disabled={finalStock === 0}>
            <ShoppingCart className="mr-1.5 h-4 w-4" />
            Add to Cart
          </Button>
          <Button asChild size="icon" className="h-10 w-10 shrink-0 rounded-lg bg-[#25D366] text-white hover:bg-[#1ebe5b]">
            <a href={whatsappOrderUrl} target="_blank" rel="noopener noreferrer" aria-label={`Order ${product.name} on WhatsApp`}>
              <WhatsAppIcon className="h-5 w-5" />
            </a>
          </Button>
        </div>
      </div>
      <div className="h-20 lg:hidden" />

      <Footer />
    </div>
  );
}

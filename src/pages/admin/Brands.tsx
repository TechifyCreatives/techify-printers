import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, Tag } from "lucide-react";

type BrandInfo = {
  name: string;
  productCount: number;
};

export default function AdminBrands() {
  const [brands, setBrands] = useState<BrandInfo[]>([]);
  const [filteredBrands, setFilteredBrands] = useState<BrandInfo[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBrands();
  }, []);

  useEffect(() => {
    if (searchQuery.trim()) {
      setFilteredBrands(
        brands.filter((b) =>
          b.name.toLowerCase().includes(searchQuery.toLowerCase())
        )
      );
    } else {
      setFilteredBrands(brands);
    }
  }, [searchQuery, brands]);

  const fetchBrands = async () => {
    setLoading(true);
    try {
      // Fetch all products and extract unique brands with counts
      const { data, error } = await supabase
        .from("products")
        .select("brand");

      if (error) throw error;

      // Count products per brand
      const brandCounts: Record<string, number> = {};
      (data || []).forEach((product) => {
        if (product.brand) {
          brandCounts[product.brand] = (brandCounts[product.brand] || 0) + 1;
        }
      });

      // Convert to array and sort by product count
      const brandArray: BrandInfo[] = Object.entries(brandCounts)
        .map(([name, productCount]) => ({ name, productCount }))
        .sort((a, b) => b.productCount - a.productCount);

      setBrands(brandArray);
      setFilteredBrands(brandArray);
    } catch (error) {
      console.error("Error fetching brands:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Brands</h1>
            <p className="text-muted-foreground mt-1">
              Brands are automatically extracted from product data
            </p>
          </div>
          <Badge variant="secondary" className="text-sm">
            {brands.length} brands
          </Badge>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search brands..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {filteredBrands.length === 0 ? (
          <div className="border rounded-lg p-8 text-center text-muted-foreground">
            <Tag className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">No Brands Found</p>
            <p className="text-sm mt-2">
              {brands.length === 0
                ? "Add products with brand names to see them here."
                : "No brands match your search."}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Brand Name</TableHead>
                <TableHead className="text-right">Products</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredBrands.map((brand, index) => (
                <TableRow key={brand.name}>
                  <TableCell className="text-muted-foreground">
                    {index + 1}
                  </TableCell>
                  <TableCell className="font-medium">{brand.name}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant="outline">{brand.productCount}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground">
          <p>
            <strong>Note:</strong> Brands are managed through product entries. To add or edit
            brands, go to the Products page and update the brand field for each product.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}

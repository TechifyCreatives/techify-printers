import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Filter } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";

interface ProductFilterProps {
  onFilterChange?: (filters: { search: string; minPrice?: number; maxPrice?: number }) => void;
  showAdvanced?: boolean;
}

export const ProductFilter = ({ onFilterChange, showAdvanced = true }: ProductFilterProps) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBudget, setSelectedBudget] = useState<string | null>(null);
  const [priceRange, setPriceRange] = useState([0, 500000]);
  const navigate = useNavigate();

  const budgetRanges = [
    { label: "0 - 50K", min: 0, max: 50000 },
    { label: "50K - 100K", min: 50000, max: 100000 },
    { label: "100K - 200K", min: 100000, max: 200000 },
    { label: "200K - 300K", min: 200000, max: 300000 },
    { label: "300K - 500K", min: 300000, max: 500000 },
    { label: "500K - 1M", min: 500000, max: 1000000 },
    { label: "Above 1M", min: 1000000, max: 10000000 },
  ];

  const handleBudgetClick = (range: typeof budgetRanges[0]) => {
    setSelectedBudget(range.label);
    if (onFilterChange) {
      onFilterChange({
        search: searchTerm,
        minPrice: range.min,
        maxPrice: range.max,
      });
    } else {
      navigate(`/products?minPrice=${range.min}&maxPrice=${range.max}&search=${searchTerm}`);
    }
  };

  const handleSearch = () => {
    if (onFilterChange) {
      onFilterChange({
        search: searchTerm,
        minPrice: selectedBudget ? budgetRanges.find(r => r.label === selectedBudget)?.min : undefined,
        maxPrice: selectedBudget ? budgetRanges.find(r => r.label === selectedBudget)?.max : undefined,
      });
    } else {
      const params = new URLSearchParams();
      if (searchTerm) params.set('search', searchTerm);
      if (selectedBudget) {
        const range = budgetRanges.find(r => r.label === selectedBudget);
        if (range) {
          params.set('minPrice', range.min.toString());
          params.set('maxPrice', range.max.toString());
        }
      }
      navigate(`/products?${params.toString()}`);
    }
  };

  const handleAdvancedSearch = () => {
    if (onFilterChange) {
      onFilterChange({
        search: searchTerm,
        minPrice: priceRange[0],
        maxPrice: priceRange[1],
      });
    } else {
      navigate(`/products?search=${searchTerm}&minPrice=${priceRange[0]}&maxPrice=${priceRange[1]}`);
    }
  };

  return (
    <div className="w-full bg-card border rounded-lg p-6 shadow-sm">
      <div className="space-y-6">
        <div>
          <h3 className="text-xl font-bold mb-2">Search Products</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Simply write the product name and press the search button
          </p>
          
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search product name"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              className="pl-10"
            />
          </div>
        </div>

        <div>
          <h4 className="font-semibold mb-3">Filter by Budget</h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
            {budgetRanges.map((range) => (
              <Button
                key={range.label}
                variant={selectedBudget === range.label ? "default" : "outline"}
                onClick={() => handleBudgetClick(range)}
                className="h-auto py-3"
              >
                {range.label}
              </Button>
            ))}
          </div>
        </div>

        {showAdvanced && (
          <div className="flex items-center justify-between">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="link" className="p-0 h-auto font-normal text-foreground">
                  <Filter className="mr-2 h-4 w-4" />
                  Click here for Advanced search
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Advanced Search</DialogTitle>
                  <DialogDescription>
                    Set custom price range for your search
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-6 py-4">
                  <div className="space-y-4">
                    <Label>Price Range (KSh)</Label>
                    <Slider
                      min={0}
                      max={1000000}
                      step={10000}
                      value={priceRange}
                      onValueChange={setPriceRange}
                      className="w-full"
                    />
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">
                        KSh {priceRange[0].toLocaleString()}
                      </span>
                      <span className="text-muted-foreground">
                        KSh {priceRange[1].toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <Button onClick={handleAdvancedSearch} className="w-full">
                    Apply Filter
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}

        <Button onClick={handleSearch} className="w-full h-12 text-base">
          Search
        </Button>
      </div>
    </div>
  );
};

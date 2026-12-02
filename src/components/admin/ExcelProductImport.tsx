/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FileSpreadsheet, Upload, Download } from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";

interface ExcelProductImportProps {
  onImportComplete: () => Promise<void>;
}

export function ExcelProductImport({
  onImportComplete,
}: ExcelProductImportProps) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);

  const downloadTemplate = () => {
    const template = [
      {
        name: "Apple iPhone 16 Pro Max 256GB",
        brand: "Apple",
        model_name: "iPhone 16 Pro Max",
        color: "Black Titanium",
        description:
          "The ultimate iPhone with A18 Pro chip and titanium design",
        price: 189999,
        discount_price: 179999,
        stock: 25,
        category_id: "paste-category-uuid-here",
        featured: "TRUE",
        warranty_info: "1 Year Apple Warranty",
        key_features:
          "A18 Pro chip|6.9-inch Super Retina XDR display|48MP camera system|Titanium design|All-day battery life",
        specifications:
          "Display:6.9-inch OLED|Processor:A18 Pro|RAM:8GB|Storage:256GB|Camera:48MP Triple|Battery:4685mAh",
        image_urls:
          "https://example.com/image1.jpg,https://example.com/image2.jpg",
      },
    ];

    const ws = XLSX.utils.json_to_sheet(template);

    // Set column widths
    ws["!cols"] = [
      { wch: 40 }, // name
      { wch: 15 }, // brand
      { wch: 25 }, // model_name
      { wch: 20 }, // color
      { wch: 50 }, // description
      { wch: 12 }, // price
      { wch: 15 }, // discount_price
      { wch: 8 }, // stock
      { wch: 40 }, // category_id
      { wch: 10 }, // featured
      { wch: 30 }, // warranty_info
      { wch: 80 }, // key_features
      { wch: 100 }, // specifications
      { wch: 80 }, // image_urls
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    XLSX.writeFile(wb, "product_import_template.xlsx");
    toast.success("Template downloaded");
  };

  const handleImport = async () => {
    if (!file) {
      toast.error("Please select a file");
      return;
    }

    setImporting(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      // Validate categories exist
      const { data: categories } = await supabase
        .from("categories")
        .select("id");
      const validCategoryIds = new Set(categories?.map((c) => c.id) || []);

      for (let i = 0; i < jsonData.length; i++) {
        const row = jsonData[i] as any;
        const rowNum = i + 2; // Excel row number (accounting for header)

        try {
          // Validate required fields
          if (!row.name || !row.price || !row.stock || !row.category_id) {
            errors.push(
              `Row ${rowNum}: Missing required fields (name, price, stock, category_id)`,
            );
            errorCount++;
            continue;
          }

          // Validate category exists
          if (!validCategoryIds.has(row.category_id)) {
            errors.push(
              `Row ${rowNum}: Invalid category_id "${row.category_id}"`,
            );
            errorCount++;
            continue;
          }

          // Parse image URLs
          const imageUrls = row.image_urls
            ? row.image_urls
                .split(",")
                .map((url: string) => url.trim())
                .filter(Boolean)
            : [];

          // Parse key features (pipe-separated)
          const keyFeatures = row.key_features
            ? row.key_features
                .split("|")
                .map((f: string) => f.trim())
                .filter(Boolean)
            : null;

          // Parse specifications (pipe-separated key:value pairs)
          let specifications: Record<string, string> | null = null;
          if (row.specifications) {
            specifications = {};
            const specPairs = row.specifications.split("|");
            for (const pair of specPairs) {
              const [key, value] = pair.split(":").map((s: string) => s.trim());
              if (key && value) {
                specifications[key] = value;
              }
            }
            if (Object.keys(specifications).length === 0) {
              specifications = null;
            }
          }

          // Parse featured field
          const featured = row.featured?.toString().toUpperCase() === "TRUE";

          const productData: any = {
            name: row.name.trim(),
            brand: row.brand?.trim() || null,
            model_name: row.model_name?.trim() || null,
            color: row.color?.trim() || null,
            description: row.description?.trim() || "",
            price: parseFloat(row.price),
            discount_price: row.discount_price
              ? parseFloat(row.discount_price)
              : null,
            stock: parseInt(row.stock),
            category_id: row.category_id,
            images: imageUrls,
            featured,
            warranty_info: row.warranty_info?.trim() || null,
            key_features: keyFeatures,
            specifications: specifications,
          };

          // Validate numbers
          if (isNaN(productData.price) || productData.price <= 0) {
            errors.push(`Row ${rowNum}: Invalid price "${row.price}"`);
            errorCount++;
            continue;
          }

          if (isNaN(productData.stock) || productData.stock < 0) {
            errors.push(`Row ${rowNum}: Invalid stock "${row.stock}"`);
            errorCount++;
            continue;
          }

          if (
            productData.discount_price !== null &&
            (isNaN(productData.discount_price) ||
              productData.discount_price >= productData.price)
          ) {
            errors.push(
              `Row ${rowNum}: Discount price must be less than regular price`,
            );
            errorCount++;
            continue;
          }

          const { error } = await supabase.from("products").insert(productData);

          if (error) {
            errors.push(`Row ${rowNum}: ${error.message}`);
            errorCount++;
          } else {
            successCount++;
          }
        } catch (err) {
          errors.push(
            `Row ${rowNum}: ${err instanceof Error ? err.message : "Unknown error"}`,
          );
          errorCount++;
        }
      }

      if (successCount > 0) {
        toast.success(
          `Successfully imported ${successCount} product${successCount > 1 ? "s" : ""}`,
        );
      }
      if (errorCount > 0) {
        toast.error(
          `Failed to import ${errorCount} product${errorCount > 1 ? "s" : ""}. Check console for details.`,
        );
        console.error("Import errors:", errors);
      }

      setOpen(false);
      setFile(null);

      // Call the onImportComplete callback to refresh the products list
      if (successCount > 0) {
        await onImportComplete();
      }
    } catch (error) {
      console.error("Import error:", error);
      toast.error("Failed to import products");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Import Excel
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import Products from Excel</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Excel File (.xlsx, .xls)</Label>
            <Input
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="mt-1"
            />
            {file && (
              <p className="text-sm text-muted-foreground mt-1">
                Selected: {file.name}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Download our template to see the required format with all new
              fields.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={downloadTemplate}
              className="w-full"
            >
              <Download className="mr-2 h-4 w-4" />
              Download Template
            </Button>
          </div>

          <div className="border-t pt-4">
            <h4 className="font-medium mb-2">Column Reference:</h4>
            <div className="text-sm text-muted-foreground space-y-1 max-h-48 overflow-y-auto">
              <p>
                <strong>Required:</strong>
              </p>
              <ul className="list-disc list-inside ml-2 space-y-0.5">
                <li>
                  <code>name</code> - Product name
                </li>
                <li>
                  <code>price</code> - Price in KSh
                </li>
                <li>
                  <code>stock</code> - Stock quantity
                </li>
                <li>
                  <code>category_id</code> - Category UUID
                </li>
              </ul>
              <p className="mt-2">
                <strong>Optional:</strong>
              </p>
              <ul className="list-disc list-inside ml-2 space-y-0.5">
                <li>
                  <code>brand</code> - Brand name
                </li>
                <li>
                  <code>model_name</code> - Model name
                </li>
                <li>
                  <code>color</code> - Color/variant
                </li>
                <li>
                  <code>description</code> - Product description
                </li>
                <li>
                  <code>discount_price</code> - Sale price
                </li>
                <li>
                  <code>featured</code> - TRUE or FALSE
                </li>
                <li>
                  <code>warranty_info</code> - Warranty details
                </li>
                <li>
                  <code>key_features</code> - Pipe-separated
                  (Feature1|Feature2|...)
                </li>
                <li>
                  <code>specifications</code> - Pipe-separated key:value
                  (Display:6.9"|RAM:8GB|...)
                </li>
                <li>
                  <code>image_urls</code> - Comma-separated URLs
                </li>
              </ul>
            </div>
          </div>

          <Button
            onClick={handleImport}
            disabled={!file || importing}
            className="w-full"
          >
            <Upload className="mr-2 h-4 w-4" />
            {importing ? "Importing..." : "Import Products"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

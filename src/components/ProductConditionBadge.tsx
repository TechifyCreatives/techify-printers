import { Badge } from "@/components/ui/badge";
import {
  formatProductCondition,
  normalizeProductCondition,
} from "@/lib/catalog";
import { cn } from "@/lib/utils";

type ProductConditionBadgeProps = {
  className?: string;
  condition?: string | null;
};

export const ProductConditionBadge = ({
  className,
  condition,
}: ProductConditionBadgeProps) => {
  const normalizedCondition = normalizeProductCondition(condition);

  return (
    <Badge
      variant="outline"
      className={cn(
        normalizedCondition === "refurbished"
          ? "border-amber-400/60 bg-amber-50 text-amber-800"
          : "border-emerald-400/60 bg-emerald-50 text-emerald-800",
        className,
      )}
    >
      {formatProductCondition(normalizedCondition)}
    </Badge>
  );
};

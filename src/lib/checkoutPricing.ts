export type DeliveryZone =
  | "shop_pickup"
  | "nairobi_cbd"
  | "satellites_sacco"
  | "central_hospitals"
  | "westlands_kilimani"
  | "south_langata"
  | "eastlands"
  | "thika_road_suburbs"
  | "lavington_dagoretti"
  | "northern_suburbs"
  | "spring_valley_kabete"
  | "kiambu_road"
  | "kahawa_githurai"
  | "upcountry_courier"
  | "karen_galleria"
  | "greater_nairobi_outer"
  | "nairobi_outside_cbd"
  | "mombasa_cbd"
  | "mombasa_outside_cbd";

export type CouponDiscountType = "fixed" | "percentage" | "free_delivery";

export type AppliedCouponSummary = {
  code: string;
  description: string | null;
  discountType: CouponDiscountType;
  discountValue: number;
  minimumOrderTotal: number | null;
};

export type DeliveryZoneOption = {
  fee: number;
  label: string;
  subtext?: string;
  value: DeliveryZone;
};

export const OUTSIDE_CBD_RATE_PER_KM = 15;
export const FREE_DELIVERY_AREAS_LABEL = "Shop Pickup";

export const DELIVERY_ZONE_OPTIONS: DeliveryZoneOption[] = [
  {
    fee: 0,
    label: "Pick Up from our Shop",
    subtext: "Free pickup from our store",
    value: "shop_pickup",
  },
  {
    fee: 100,
    label: "Delivery within CBD",
    subtext: "Nairobi Central Business District",
    value: "nairobi_cbd",
  },
  {
    fee: 200,
    label: "Thika, Kikuyu, Ruiru, Juja, Syokimau, Ngong, Kitengela",
    subtext: "Via Super Metro, Rembo Sacco, etc.",
    value: "satellites_sacco",
  },
  {
    fee: 300,
    label: "Upperhill, Community, Hurlingham, KNH, Pangani, Ngara",
    subtext: "Valley Road, Nairobi Hospital, Ojijo Road",
    value: "central_hospitals",
  },
  {
    fee: 350,
    label: "Westlands, Kilimani, Kileleshwa, Riverside, Parklands",
    subtext: "ABC, Westgate, MP Shah, Aga Khan, Oshwal",
    value: "westlands_kilimani",
  },
  {
    fee: 350,
    label: "South B, South C, Lang'ata, Nairobi West, Madaraka",
    subtext: "Mbagathi, Bellevue, Nextgen Mall, Carnivore, Panari",
    value: "south_langata",
  },
  {
    fee: 400,
    label: "Donholm, Umoja, Kayole, Buruburu, Komarock, Saika",
    subtext: "Shauri Moyo, Huruma, Kariobangi, Dandora",
    value: "eastlands",
  },
  {
    fee: 400,
    label: "Garden City, TRM, Roasters, USIU, Mountain Mall",
    subtext: "Ngumba and surrounding areas",
    value: "thika_road_suburbs",
  },
  {
    fee: 400,
    label: "Lavington, Junction Mall, Kibra, Kawangware, Riruta",
    subtext: "Dagoretti Corner, Wanyee, Kabiria, Naivasha Road",
    value: "lavington_dagoretti",
  },
  {
    fee: 500,
    label: "Gigiri, Village Market, Runda, Ruaka",
    subtext: "Diplomatic zone & Ruaka",
    value: "northern_suburbs",
  },
  {
    fee: 500,
    label: "Kangemi, Loresho, Mountain View, Spring Valley",
    subtext: "Peponi Road, Lower Kabete Areas",
    value: "spring_valley_kabete",
  },
  {
    fee: 500,
    label: "Muthaiga North, Ridgeways, Fourways, Thindigua",
    subtext: "Kiambu Road corridor",
    value: "kiambu_road",
  },
  {
    fee: 500,
    label: "Zimmerman, Thome, Githurai 44/45, Kahawa West/Sukari",
    subtext: "Kahawa Wendani & environs",
    value: "kahawa_githurai",
  },
  {
    fee: 450,
    label: "Outside Nairobi via Courier",
    subtext: "2NK, Northrift, Easycoach, Ena Coach, Guardian",
    value: "upcountry_courier",
  },
  {
    fee: 700,
    label: "Karen Area, Galleria Mall",
    subtext: "Karen, Hardy, Langata Link",
    value: "karen_galleria",
  },
  {
    fee: 800,
    label: "Rongai, Kiambu Town, Ngong Town, Tatu City",
    subtext: "Kikuyu Town & Greater Outskirts",
    value: "greater_nairobi_outer",
  },
];

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

export function isDeliveryZone(value: string | null | undefined): value is DeliveryZone {
  if (!value) return false;
  return (
    DELIVERY_ZONE_OPTIONS.some((option) => option.value === value) ||
    value === "nairobi_outside_cbd" ||
    value === "mombasa_cbd" ||
    value === "mombasa_outside_cbd"
  );
}

export function normalizeDeliveryZone(value: string | null | undefined): DeliveryZone | null {
  return isDeliveryZone(value) ? value : null;
}

export function getDeliveryZoneOption(deliveryZone: DeliveryZone) {
  return (
    DELIVERY_ZONE_OPTIONS.find((option) => option.value === deliveryZone) ||
    DELIVERY_ZONE_OPTIONS[0]
  );
}

export function isOutsideCbdDeliveryZone(
  deliveryZone: DeliveryZone | string | null | undefined,
) {
  return (
    deliveryZone === "nairobi_outside_cbd" ||
    deliveryZone === "mombasa_outside_cbd"
  );
}

export function parseDeliveryDistanceKm(
  value: number | string | null | undefined,
) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const numericValue =
    typeof value === "number" ? value : Number.parseFloat(String(value));

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return null;
  }

  return roundCurrency(numericValue);
}

export function getDeliveryDistanceValidationMessage(
  deliveryZone: DeliveryZone,
  distanceKm: number | string | null | undefined,
) {
  if (!isOutsideCbdDeliveryZone(deliveryZone)) {
    return null;
  }

  if (parseDeliveryDistanceKm(distanceKm) === null) {
    return "Enter the delivery distance in km for locations outside the CBD.";
  }

  return null;
}

export function calculateDeliveryFee({
  deliveryZone,
  distanceKm,
}: {
  deliveryZone: DeliveryZone;
  distanceKm?: number | string | null;
}) {
  const option = DELIVERY_ZONE_OPTIONS.find((opt) => opt.value === deliveryZone);
  if (option) {
    return {
      deliveryFee: option.fee,
      normalizedDistanceKm: null,
    };
  }

  if (isOutsideCbdDeliveryZone(deliveryZone)) {
    const normalizedDistanceKm = parseDeliveryDistanceKm(distanceKm);
    if (normalizedDistanceKm !== null) {
      return {
        deliveryFee: roundCurrency(normalizedDistanceKm * OUTSIDE_CBD_RATE_PER_KM),
        normalizedDistanceKm,
      };
    }
  }

  return {
    deliveryFee: 0,
    normalizedDistanceKm: null,
  };
}

export function normalizeCouponCode(code?: string | null) {
  return (code || "").trim().toUpperCase().replace(/\s+/g, "");
}

export function calculateCouponDiscountAmount({
  coupon,
  deliveryFee,
  subtotal,
}: {
  coupon: AppliedCouponSummary;
  deliveryFee: number;
  subtotal: number;
}) {
  const safeSubtotal = Math.max(subtotal, 0);
  const safeDeliveryFee = Math.max(deliveryFee, 0);

  let rawDiscount = 0;

  switch (coupon.discountType) {
    case "percentage":
      rawDiscount = safeSubtotal * (coupon.discountValue / 100);
      return roundCurrency(Math.min(rawDiscount, safeSubtotal));
    case "fixed":
      rawDiscount = coupon.discountValue;
      return roundCurrency(Math.min(rawDiscount, safeSubtotal));
    case "free_delivery":
      return roundCurrency(Math.min(coupon.discountValue || safeDeliveryFee, safeDeliveryFee));
    default:
      return 0;
  }
}

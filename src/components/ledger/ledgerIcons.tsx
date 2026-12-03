import {
  ShoppingCart,
  Coffee,
  Utensils,
  Package,
  Car,
  Film,
  HeartPulse,
  Zap,
  Wine,
  Home as HomeIcon,
  Receipt,
  Cpu,
  Tv,
  Cloud,
  Award,
  Coins,
  TrendingUp,
  PieChart,
  Landmark,
  Building2,
  FileText,
  CreditCard,
  GraduationCap,
  Users,
  Stethoscope,
  Wallet,
  LineChart,
  type LucideIcon,
} from "lucide-react";

export const EXPENSE_CATEGORY_ICONS: Record<string, LucideIcon> = {
  groceries: ShoppingCart,
  cafe: Coffee,
  dining: Utensils,
  shopping: Package,
  transit: Car,
  entertainment: Film,
  health: HeartPulse,
  utilities: Zap,
  drinks: Wine,
  home: HomeIcon,
  misc: Receipt,
};

export function getExpenseCategoryIcon(key?: string | null): LucideIcon {
  if (!key) return Receipt;
  return EXPENSE_CATEGORY_ICONS[key] || Receipt;
}

export const SUBSCRIPTION_CATEGORY_ICONS: Record<string, LucideIcon> = {
  SAAS: Cpu,
  MEDIA: Tv,
  INFRA: Cloud,
  HEALTH: HeartPulse,
  UTILITIES: Zap,
  MEMBERSHIP: Award,
  OTHER: Package,
};

export function getSubscriptionCategoryIcon(category?: string | null): LucideIcon {
  if (!category) return Package;
  return SUBSCRIPTION_CATEGORY_ICONS[category] || Package;
}

export const INVESTMENT_CATEGORY_ICONS: Record<string, LucideIcon> = {
  GOLD_PRECIOUS_METALS: Coins,
  STOCKS_ETF: TrendingUp,
  MUTUAL_FUND: PieChart,
  CRYPTO: Zap,
  RETIREMENT: Landmark,
  REAL_ESTATE_REIT: Building2,
  BONDS_TREASURY: FileText,
  OTHER: Package,
};

export function getInvestmentCategoryIcon(assetType?: string | null): LucideIcon {
  if (!assetType) return Package;
  return INVESTMENT_CATEGORY_ICONS[assetType] || Package;
}

export const DEBT_TYPE_ICONS: Record<string, LucideIcon> = {
  CREDIT_CARD: CreditCard,
  STUDENT_LOAN: GraduationCap,
  AUTO_LOAN: Car,
  MORTGAGE: HomeIcon,
  PERSONAL: Users,
  MEDICAL: Stethoscope,
  OTHER: FileText,
};

export function getDebtTypeIcon(debtType?: string | null): LucideIcon {
  if (!debtType) return FileText;
  return DEBT_TYPE_ICONS[debtType] || FileText;
}

export const ASSET_CATEGORY_ICONS: Record<string, LucideIcon> = {
  CASH_CHECKING: Wallet,
  HYSA: TrendingUp,
  INVESTMENT: LineChart,
  RETIREMENT: Landmark,
  REAL_ESTATE: Building2,
  CRYPTO: Coins,
  OTHER: Package,
};

export function getAssetCategoryIcon(category?: string | null): LucideIcon {
  if (!category) return Package;
  return ASSET_CATEGORY_ICONS[category] || Package;
}

/** Semantic CSS tone tokens per subscription/investment/asset category */
export const CATEGORY_TONE_VARS: Record<string, string> = {
  SAAS: "var(--cyan)",
  MEDIA: "var(--pink)",
  INFRA: "var(--yel)",
  HEALTH: "var(--lime)",
  UTILITIES: "var(--orange)",
  MEMBERSHIP: "var(--violet)",
  OTHER: "var(--mint)",
  GOLD_PRECIOUS_METALS: "var(--yel)",
  STOCKS_ETF: "var(--cyan)",
  MUTUAL_FUND: "var(--orange)",
  CRYPTO: "var(--pink)",
  RETIREMENT: "var(--violet)",
  REAL_ESTATE_REIT: "var(--mint)",
  BONDS_TREASURY: "var(--lime)",
  CASH_CHECKING: "var(--cyan)",
  HYSA: "var(--mint)",
  INVESTMENT: "var(--yel)",
  REAL_ESTATE: "var(--lime)",
};

export function getCategoryToneVar(key?: string | null): string {
  if (!key) return "var(--cyan)";
  return CATEGORY_TONE_VARS[key] || "var(--cyan)";
}

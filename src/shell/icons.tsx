// One icon per screen, used by every navigation that names it.
import {
  BookOpen,
  CalendarClock,
  ChartNoAxesCombined,
  Database,
  LayoutDashboard,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Screen } from "../routes";

export const ICONS: Record<Screen, LucideIcon> = {
  overview: LayoutDashboard,
  income: Wallet,
  payments: CalendarClock,
  gains: ChartNoAxesCombined,
  deductions: ReceiptText,
  year: BookOpen,
  sources: Database,
};

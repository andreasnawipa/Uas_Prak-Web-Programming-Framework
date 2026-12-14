import { Award, FileWarning, Flag, History, LayoutDashboard, LifeBuoy, Link2, Puzzle, ScanSearch, ScrollText, Settings, ShieldAlert, Target, User, Users, type LucideIcon } from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** halaman root bagian ini; tidak ikut aktif saat berada di sub-halaman lain */
  exact?: boolean;
}

export const USER_NAV: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, exact: true },
  { label: "Scam Scanner", href: "/scanner", icon: ScanSearch },
  { label: "Scan History", href: "/history", icon: History },
  { label: "URL Checker", href: "/url-checker", icon: Link2 },
  { label: "Scam Challenge", href: "/challenge", icon: Target },
  { label: "Safety Guide", href: "/safety-guide", icon: LifeBuoy },
  { label: "Report Scam", href: "/report", icon: Flag },
  { label: "Achievements", href: "/achievements", icon: Award },
  { label: "Profile", href: "/profile", icon: User },
  { label: "Settings", href: "/settings", icon: Settings },
];

export const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, exact: true },
  { label: "User Management", href: "/admin/users", icon: Users },
  { label: "Report Management", href: "/admin/reports", icon: FileWarning },
  { label: "Detection Rules", href: "/admin/rules", icon: ShieldAlert },
  { label: "Challenge Management", href: "/admin/challenges", icon: Puzzle },
  { label: "Activity Logs", href: "/admin/logs", icon: ScrollText },
];

export function isActive(item: NavItem, pathname: string) {
  return pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
}

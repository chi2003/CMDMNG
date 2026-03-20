/**
 * app-sidebar.tsx
 * The collapsible navigation sidebar for CMD Manager.
 * Supports two states: expanded (icon + label) and icon-only (collapsed).
 * Provides main navigation links, a theme switcher, and tooltips when collapsed.
 *
 * Color behavior:
 *   - Default  : icon + text are gray (muted)
 *   - Hover    : icon + text turn white
 *   - Active   : text turns white; icon turns its designated accent color
 *                (primary blue for normal pages, orange for Registry, purple for Groups)
 */

import {
  Terminal, Layers, Settings, Moon, Sun, Laptop, DatabaseZap, FolderKanban, Home,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { useTheme } from "./theme-provider";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/tooltip";
import { SidebarTrigger } from "@/components/ui/sidebar";

/* ─── Nav item type ──────────────────────────────────────────────────── */
// Each navigation item has a label, route, icon component, and optional accent color.
type NavItem = {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: "orange" | "purple"; // undefined = default primary-blue accent
};

/* ─── Primary navigation (top group) ────────────────────────────────── */
const navItems: NavItem[] = [
  { title: "Home",             href: "/",         icon: Home },
  { title: "Commands",         href: "/commands", icon: Terminal },
  { title: "Command Chains",   href: "/chains",   icon: Layers },
  { title: "Registry Manager", href: "/registry", icon: DatabaseZap, accent: "orange" },
];

/* ─── Secondary navigation (bottom group) ───────────────────────────── */
const bottomItems: NavItem[] = [
  { title: "Groups",   href: "/groups",   icon: FolderKanban, accent: "purple" },
  { title: "Settings", href: "/settings", icon: Settings },
];

/* ─── NavButton ──────────────────────────────────────────────────────── */
/**
 * Renders a single navigation button inside the sidebar.
 * - Wraps itself in a Tooltip when the sidebar is collapsed (icon-only mode).
 * - Computes button wrapper classes (text color) and icon classes separately
 *   so that icon and label can receive different colors on the active state.
 */
function NavButton({ item, location }: { item: NavItem; location: string }) {
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";
  const isActive = location === item.href;

  /**
   * getButtonClass — wrapper text color
   *   Inactive : gray → white on hover (text-muted-foreground hover:text-white)
   *   Active   : always white text (the icon overrides its own color separately)
   */
  const getButtonClass = () => {
    const base = "my-0.5 px-3 py-2.5 rounded-xl font-medium shadow-sm transition-all duration-200";
    if (isActive) {
      // Active: tinted background + white text; background tint matches accent
      if (item.accent === "orange") return `${base} bg-orange-400/10 text-white`;
      if (item.accent === "purple") return `${base} bg-purple-400/10 text-white`;
      return `${base} bg-primary/10 text-white`;
    }
    // Inactive: gray, turns white on hover regardless of accent
    return `${base} hover:bg-secondary text-muted-foreground hover:text-white`;
  };

  /**
   * getIconClass — icon-specific color
   *   Inactive : inherits wrapper color (gray → white on hover)
   *   Active   : pinned to its designated accent color
   */
  const getIconClass = () => {
    if (isActive) {
      if (item.accent === "orange") return "w-5 h-5 text-orange-400 shrink-0";
      if (item.accent === "purple") return "w-5 h-5 text-purple-400 shrink-0";
      return "w-5 h-5 text-primary shrink-0";
    }
    // Inactive: no explicit color — inherits gray/white from wrapper
    return "w-5 h-5 shrink-0";
  };

  // The actual button element (shared between tooltip and non-tooltip paths)
  const button = (
    <SidebarMenuButton
      asChild
      isActive={isActive}
      className={getButtonClass()}
    >
      <Link href={item.href} className="flex items-center gap-3 w-full">
        <item.icon className={getIconClass()} />
        {/* Label is hidden in icon-only (collapsed) mode */}
        {!isCollapsed && <span>{item.title}</span>}
      </Link>
    </SidebarMenuButton>
  );

  // In collapsed mode, wrap with a right-side tooltip showing the page name
  if (isCollapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right" className="font-medium">
          {item.title}
        </TooltipContent>
      </Tooltip>
    );
  }

  return button;
}

/* ─── AppSidebar ─────────────────────────────────────────────────────── */
/**
 * Root sidebar component.
 * - Header: app logo + name + collapse toggle button.
 * - Body: primary nav group + secondary nav group pushed to bottom.
 * - Footer: theme switcher dropdown (Light / Dark / System).
 */
export function AppSidebar() {
  const [location] = useLocation();   // current route for active-state detection
  const { setTheme, theme } = useTheme();
  const { state } = useSidebar();
  const isCollapsed = state === "collapsed";

  return (
    <Sidebar collapsible="icon" className="border-r border-border/50 glass">
      <SidebarContent>

        {/* ── Header: logo + app name + collapse toggle ─────────────── */}
        <div className={`flex items-center border-b border-border/30 ${isCollapsed ? "p-3 justify-center" : "px-5 py-4 gap-3"}`}>
          {/* App logo icon */}
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-lg shadow-primary/30 shrink-0">
            <Terminal className="text-primary-foreground w-4 h-4" />
          </div>
          {/* App name — hidden when collapsed */}
          {!isCollapsed && <span className="font-bold text-base tracking-tight">CMD Manager</span>}
          {/* Collapse toggle placed inline when expanded */}
          {!isCollapsed && (
            <SidebarTrigger className="ml-auto w-8 h-8 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors" />
          )}
        </div>

        {/* Collapse toggle shown below header when in icon-only mode */}
        {isCollapsed && (
          <div className="flex justify-center pt-2 pb-1">
            <SidebarTrigger className="w-8 h-8 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors" />
          </div>
        )}

        {/* ── Primary nav group (Library) ───────────────────────────── */}
        <SidebarGroup className="pt-3">
          {/* Section label — hidden when collapsed */}
          {!isCollapsed && (
            <SidebarGroupLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 px-3">
              Library
            </SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <NavButton item={item} location={location} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* ── Secondary nav group (Groups + Settings) ──────────────── */}
        {/* mt-auto pushes this group to the bottom of the sidebar */}
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            <SidebarMenu>
              {bottomItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <NavButton item={item} location={location} />
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

      </SidebarContent>

      {/* ── Footer: theme switcher ────────────────────────────────── */}
      <SidebarFooter className="p-3 border-t border-border/50">
        <DropdownMenu>
          {/* Trigger: shows the current theme icon + label (collapsed = icon only) */}
          <DropdownMenuTrigger asChild>
            <button className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors outline-none focus:ring-2 focus:ring-primary/20 ${isCollapsed ? "justify-center" : "justify-between"}`}>
              <div className="flex items-center gap-2 text-sm font-medium min-w-0">
                {/* Icon reflects the active theme */}
                {theme === "light" ? <Sun className="w-4 h-4 shrink-0" /> : theme === "dark" ? <Moon className="w-4 h-4 shrink-0" /> : <Laptop className="w-4 h-4 shrink-0" />}
                {!isCollapsed && <span className="capitalize truncate">{theme} Theme</span>}
              </div>
            </button>
          </DropdownMenuTrigger>

          {/* Theme options dropdown — pops right when collapsed, upward when expanded */}
          <DropdownMenuContent align={isCollapsed ? "center" : "end"} side={isCollapsed ? "right" : "top"} className="w-48 glass rounded-xl border-border/50">
            <DropdownMenuItem onClick={() => setTheme("light")} className="cursor-pointer rounded-lg m-1">
              <Sun className="mr-2 h-4 w-4" /> Light
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("dark")} className="cursor-pointer rounded-lg m-1">
              <Moon className="mr-2 h-4 w-4" /> Dark
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setTheme("system")} className="cursor-pointer rounded-lg m-1">
              <Laptop className="mr-2 h-4 w-4" /> System
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

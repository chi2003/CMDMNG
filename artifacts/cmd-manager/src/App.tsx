/**
 * App.tsx
 * Root application component for CMD Manager.
 *
 * Responsibilities:
 * 1. Wraps the entire app in global providers (QueryClient, Theme, Tooltip, Sidebar).
 * 2. Renders the AppSidebar and the main content area side-by-side.
 * 3. Defines all client-side routes via wouter's Switch/Route.
 * 4. Shows a mobile-only header with a sidebar toggle for narrow viewports.
 *
 * Provider hierarchy (outermost → innermost):
 *   QueryClientProvider  — React Query cache for all data hooks
 *   ThemeProvider        — dark/light/system theme with localStorage persistence
 *   TooltipProvider      — enables Radix tooltips throughout the component tree
 *   SidebarProvider      — tracks sidebar expanded/collapsed state globally
 */

import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";

/* ─── Page imports ───────────────────────────────────────────────────── */
import HomePage from "@/pages/home";
import CommandsPage from "@/pages/commands";
import ChainsPage from "@/pages/chains";
import RegistryPage from "@/pages/registry";
import GroupsPage from "@/pages/groups";
import SettingsPage from "@/pages/settings";
import NotFound from "@/pages/not-found";

/* ─── React Query client ─────────────────────────────────────────────── */
// Single shared QueryClient instance; default staleTime etc. are kept at library defaults.
const queryClient = new QueryClient();

/* ─── Router ─────────────────────────────────────────────────────────── */
/**
 * Declares all client-side routes.
 * Routes are matched top-to-bottom; the wildcard at the bottom catches 404s.
 */
function Router() {
  return (
    <Switch>
      <Route path="/"          component={HomePage} />
      <Route path="/commands"  component={CommandsPage} />
      <Route path="/chains"    component={ChainsPage} />
      <Route path="/registry"  component={RegistryPage} />
      <Route path="/groups"    component={GroupsPage} />
      <Route path="/settings"  component={SettingsPage} />
      <Route                   component={NotFound} />
    </Switch>
  );
}

/* ─── App ────────────────────────────────────────────────────────────── */
/**
 * Top-level layout:
 *   ┌────────────┬───────────────────────────────────┐
 *   │ AppSidebar │  mobile header (hidden on desktop) │
 *   │            ├───────────────────────────────────┤
 *   │            │  <Router> (page content)           │
 *   └────────────┴───────────────────────────────────┘
 *
 * Decorative radial gradient blobs are positioned absolutely behind content
 * to add depth without affecting layout.
 */
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="cmd-manager-theme">
        <TooltipProvider>
          <SidebarProvider>
            <div className="flex h-screen w-full bg-background overflow-hidden relative">

              {/* Decorative background glows (purely visual, pointer-events: none) */}
              <div className="absolute top-0 left-[20%] w-[500px] h-[500px] bg-primary/5 rounded-full blur-[100px] pointer-events-none" />
              <div className="absolute bottom-0 right-[10%] w-[400px] h-[400px] bg-accent/5 rounded-full blur-[120px] pointer-events-none" />

              {/* Collapsible sidebar — handles its own expanded/collapsed rendering */}
              <AppSidebar />

              {/* Main content column */}
              <div className="flex flex-col flex-1 relative z-10 w-full overflow-hidden">

                {/* Mobile-only sticky header — hidden on md+ screens where sidebar is always visible */}
                <header className="flex items-center justify-between p-4 bg-background/40 backdrop-blur-md border-b border-border/30 z-20 sticky top-0 md:hidden">
                  <div className="flex items-center gap-3">
                    {/* Hamburger toggle for the sidebar on mobile */}
                    <SidebarTrigger
                      data-testid="button-sidebar-toggle"
                      className="w-10 h-10 rounded-lg hover:bg-secondary"
                    />
                    <span className="font-bold tracking-tight">CMD Manager</span>
                  </div>
                </header>

                {/* Scrollable page content area */}
                <main className="flex-1 overflow-y-auto w-full scroll-smooth">
                  <Router />
                </main>
              </div>

            </div>
          </SidebarProvider>

          {/* Toast notification overlay (rendered at root level, outside layout flow) */}
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;

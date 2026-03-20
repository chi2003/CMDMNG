/**
 * home.tsx
 * The Home page — quick-access panel for common Windows registry tweaks and preferences.
 *
 * Structure:
 * - Two sections: "System Tweaks" and "Preferences"
 * - Each row has a checkbox (visual toggle), a clickable description label,
 *   and an optional command name shown on wider screens.
 * - Clicking a description row opens the DetailDialog for the matching registry command.
 * - Commands are looked up by stable demo IDs from the registry store.
 *
 * Note: checkboxes here are UI-only — they track local state only and do not
 * execute anything. They serve as a "mark as done" visual tracker.
 */

import { useState } from "react";
import { useRegistryCommands } from "@/hooks/use-registry";
import { Command } from "@/lib/store";
import { DetailDialog } from "@/components/detail-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Zap, Monitor, Loader2 } from "lucide-react";

/* ─── Static section data ────────────────────────────────────────────── */
// Each item maps a stable registry command ID to a short human-friendly description.
type HomeItem = { id: string; brief: string };

// System tweaks: privacy and startup-related registry changes
const SYSTEM_TWEAKS: HomeItem[] = [
  { id: "demo-reg-telemetry",   brief: "Disable Windows telemetry data collection" },
  { id: "demo-reg-cortana",     brief: "Disable Cortana search assistant" },
  { id: "demo-reg-faststartup", brief: "Disable Fast Startup / Hybrid Boot" },
];

// Appearance / explorer preferences
const PREFERENCES: HomeItem[] = [
  { id: "demo-reg-darksys",     brief: "Switch system UI (taskbar, Start) to Dark Mode" },
  { id: "demo-reg-lightsys",    brief: "Switch system UI (taskbar, Start) to Light Mode" },
  { id: "demo-reg-darkapps",    brief: "Switch apps to Dark Mode" },
  { id: "demo-reg-lightapps",   brief: "Switch apps to Light Mode" },
  { id: "demo-reg-fileext",     brief: "Show file extensions in File Explorer" },
  { id: "demo-reg-hiddenfiles", brief: "Show hidden files and folders" },
];

/* ─── Section component ──────────────────────────────────────────────── */
/**
 * Renders a titled section card (System Tweaks or Preferences).
 *
 * Props:
 *   title        — section heading
 *   icon         — Lucide icon component shown in the header
 *   items        — list of HomeItem objects
 *   commandMap   — Map<id, Command> for looking up registry commands by ID
 *   checked      — Set of IDs that the user has ticked
 *   onToggle     — toggles a checkbox on/off in the parent's checked Set
 *   onOpenDetail — opens DetailDialog for the clicked command
 *   accentClass  — Tailwind classes for the section header background tint
 *   iconClass    — Tailwind text-color class for the header icon
 */
function Section({
  title,
  icon: Icon,
  items,
  commandMap,
  checked,
  onToggle,
  onOpenDetail,
  accentClass,
  iconClass,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  items: HomeItem[];
  commandMap: Map<string, Command>;
  checked: Set<string>;
  onToggle: (id: string) => void;
  onOpenDetail: (cmd: Command) => void;
  accentClass: string;
  iconClass: string;
}) {
  return (
    <div className="bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden">
      {/* Section header with icon and title */}
      <div className={`px-6 py-4 border-b border-border/50 flex items-center gap-3 ${accentClass}`}>
        <Icon className={`w-5 h-5 ${iconClass}`} />
        <h2 className="font-semibold text-base tracking-tight">{title}</h2>
      </div>

      {/* Row list — one row per HomeItem */}
      <div className="divide-y divide-border/30">
        {items.map(({ id, brief }) => {
          // Look up the full Command object by the item's stable demo ID
          const cmd = commandMap.get(id);
          const isChecked = checked.has(id);

          return (
            <div key={id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-secondary/30 transition-colors">
              {/* Checkbox — purely visual, tracks local checked state */}
              <Checkbox
                id={`chk-${id}`}
                checked={isChecked}
                onCheckedChange={() => onToggle(id)}
                className="shrink-0"
              />

              {/* Description label — clicking opens the detail dialog if the command exists */}
              <button
                className="flex-1 text-left text-sm text-foreground/80 hover:text-foreground transition-colors leading-snug disabled:opacity-40 disabled:cursor-default"
                onClick={() => cmd && onOpenDetail(cmd)}
                disabled={!cmd}
                title={cmd ? `Open detail: ${cmd.name}` : "Not found in registry store"}
              >
                {brief}
              </button>

              {/* Command name shown as a monospace hint on wider screens */}
              {cmd && (
                <span className="text-[10px] font-mono text-muted-foreground/60 shrink-0 hidden sm:block truncate max-w-[180px]">
                  {cmd.name}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── HomePage ───────────────────────────────────────────────────────── */
/**
 * Top-level home page.
 * - Fetches all registry commands to build a lookup Map.
 * - Maintains a Set of "checked" item IDs (local session state, not persisted).
 * - Controls the detail dialog open/close state.
 */
export default function HomePage() {
  // Fetch registry commands to resolve demo IDs → full Command objects
  const { data: registryCommands = [], isLoading } = useRegistryCommands();

  // Local checked state: Set of IDs that the user has ticked
  const [checked, setChecked] = useState<Set<string>>(new Set());

  // Detail dialog state
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCommand, setDetailCommand] = useState<Command | null>(null);

  // Build an O(1) lookup map: command ID → Command object
  const commandMap = new Map<string, Command>(
    registryCommands.map(c => [c.id, c])
  );

  // Toggle a checkbox ID in the checked Set (immutable update)
  const handleToggle = (id: string) => {
    setChecked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Open the detail dialog for a specific command
  const handleOpenDetail = (cmd: Command) => {
    setDetailCommand(cmd);
    setDetailOpen(true);
  };

  // Show a centered spinner while registry commands are loading
  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col p-6 lg:p-8 max-w-3xl mx-auto w-full">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Home</h1>
        <p className="text-muted-foreground mt-1">
          Quick access to common system tweaks and preferences. Click a description to view full details.
        </p>
      </div>

      {/* Two stacked section cards */}
      <div className="space-y-6">
        {/* System Tweaks — primary/blue accent */}
        <Section
          title="System Tweaks"
          icon={Zap}
          items={SYSTEM_TWEAKS}
          commandMap={commandMap}
          checked={checked}
          onToggle={handleToggle}
          onOpenDetail={handleOpenDetail}
          accentClass="bg-primary/5"
          iconClass="text-primary"
        />

        {/* Preferences — purple accent */}
        <Section
          title="Preferences"
          icon={Monitor}
          items={PREFERENCES}
          commandMap={commandMap}
          checked={checked}
          onToggle={handleToggle}
          onOpenDetail={handleOpenDetail}
          accentClass="bg-purple-500/5"
          iconClass="text-purple-400"
        />
      </div>

      {/* Detail dialog — read-only view, no edit/delete actions on Home */}
      <DetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        command={detailCommand}
      />
    </div>
  );
}

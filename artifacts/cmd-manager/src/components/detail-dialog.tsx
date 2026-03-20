/**
 * detail-dialog.tsx
 * Read-only detail view for a single Command or registry Command.
 *
 * Displays:
 * - Header: shell icon, command name, category badge
 * - Description with whitespace-pre-wrap so multi-line descriptions render correctly
 * - Command block: syntax-highlighted code area with a one-click copy button
 * - Footer: Delete button (left, red outline) + Edit button (right, opens form)
 *
 * The dialog closes before calling onEdit or onDelete so the parent can open
 * a different dialog (form or confirmation) without overlap.
 */

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Command } from "@/lib/store";
import { Copy, Check, Edit2, Trash2 } from "lucide-react";
import { useState } from "react";
import { CategoryBadge } from "@/components/category-badge";
import { ShellIcon } from "@/components/shell-icon";

/* ─── Props ──────────────────────────────────────────────────────────── */
type DetailDialogProps = {
  command: Command | null;      // null = nothing selected; dialog renders nothing
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (cmd: Command) => void;    // optional — not shown on Home page
  onDelete?: (id: string) => void;    // optional — not shown on Home page
};

/* ─── DetailDialog ───────────────────────────────────────────────────── */
export function DetailDialog({ command, open, onOpenChange, onEdit, onDelete }: DetailDialogProps) {
  // Copy button toggles between "Copy" and "Copied ✓" for 2 seconds
  const [copied, setCopied] = useState(false);

  // Nothing to display — bail early to avoid rendering an empty shell
  if (!command) return null;

  // Copy command text to clipboard and show brief confirmation
  const handleCopy = () => {
    navigator.clipboard.writeText(command.command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Confirm deletion with a native browser dialog before calling onDelete
  const handleDelete = () => {
    if (window.confirm(`Delete "${command.name}"? This cannot be undone.`)) {
      onOpenChange(false); // close first to avoid UI glitch
      onDelete?.(command.id);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px] glass rounded-2xl border-border/50 p-0 overflow-hidden">

        {/* ── Header ─────────────────────────────────────────────── */}
        <DialogHeader className="p-6 pb-4 border-b border-border/50 bg-background/50">
          <div className="flex items-start gap-3">
            {/* Shell-specific icon (CMD, PowerShell, or both) */}
            <ShellIcon shell={command.shell} />
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl leading-tight">{command.name}</DialogTitle>
              {/* Category badge shown below the title */}
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <CategoryBadge category={command.category} />
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* ── Body ───────────────────────────────────────────────── */}
        <div className="p-6 space-y-5">
          {/* Description — whitespace-pre-wrap preserves newlines entered via Enter */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Description</p>
            <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{command.description}</p>
          </div>

          {/* Command code block */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Command</p>
            <div className="relative group rounded-xl bg-[#0D1117] border border-border/30 overflow-hidden">
              {/* Code block toolbar: shell label + copy button */}
              <div className="flex justify-between items-center px-4 py-2.5 bg-gray-900/80 border-b border-gray-800">
                <span className="text-xs font-mono text-gray-400">
                  {command.shell === "powershell"
                    ? "PowerShell"
                    : command.shell === "both"
                    ? "CMD / PowerShell"
                    : "Command Prompt"}
                </span>
                <button
                  onClick={handleCopy}
                  className="text-gray-400 hover:text-white transition-colors flex items-center gap-1.5 text-xs"
                >
                  {copied
                    ? <Check className="w-3 h-3 text-green-400" />
                    : <Copy className="w-3 h-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              {/* Command text — monospace, wraps long lines */}
              <pre className="p-4 text-sm font-mono text-blue-300 whitespace-pre-wrap break-all leading-relaxed">
                {command.command}
              </pre>
            </div>
          </div>
        </div>

        {/* ── Footer: Delete (left) + Edit (right) ───────────────── */}
        <div className="px-6 pb-6 flex items-center gap-3">
          {/* Delete — shown only when onDelete is provided (not on Home page) */}
          {onDelete && (
            <Button
              variant="outline"
              onClick={handleDelete}
              className="rounded-xl mr-auto border-red-500/50 text-red-500 hover:bg-red-500/10 hover:border-red-500 hover:text-red-500"
            >
              <Trash2 className="w-4 h-4 mr-2" /> Delete
            </Button>
          )}
          {/* Edit — closes this dialog then opens the form dialog in the parent */}
          {onEdit && (
            <Button
              variant="outline"
              onClick={() => { onOpenChange(false); onEdit(command); }}
              className="rounded-xl border-border/50"
            >
              <Edit2 className="w-4 h-4 mr-2" /> Edit
            </Button>
          )}
        </div>

      </DialogContent>
    </Dialog>
  );
}

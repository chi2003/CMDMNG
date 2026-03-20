/**
 * chain-detail-dialog.tsx
 * Read-only detail view for a CommandChain (multi-step workflow).
 *
 * Displays:
 * - Header: shell icon, chain name, description, category badge, step count
 * - Scrollable step list — each step shows its number, prefix label, and
 *   a copyable code block for the command
 * - Footer: Delete (left, red outline) + Edit (right)
 *
 * The dialog is scrollable internally (ScrollArea) to handle chains with many steps
 * without the dialog growing beyond the viewport.
 */

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CommandChain } from "@/lib/store";
import { Copy, Check, Edit2, ListOrdered, Trash2 } from "lucide-react";
import { useState } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CategoryBadge } from "@/components/category-badge";
import { ShellIcon } from "@/components/shell-icon";

/* ─── Props ──────────────────────────────────────────────────────────── */
type ChainDetailDialogProps = {
  chain: CommandChain | null;     // null = nothing selected
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: (chain: CommandChain) => void;
  onDelete?: (id: string) => void;
};

/* ─── CopyableCommand ────────────────────────────────────────────────── */
/**
 * Small inline component that renders a single step's command as a dark
 * code block with a floating copy button.
 * Each instance manages its own "copied" flash state independently.
 */
function CopyableCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group rounded-lg border overflow-hidden bg-[#0D1117] border-border/30">
      {/* Command text — monospace, wraps long lines, blue syntax tint */}
      <pre className="p-3 pr-12 text-xs font-mono whitespace-pre-wrap break-all leading-relaxed text-blue-300">
        {command}
      </pre>
      {/* Floating copy button — top-right corner */}
      <Button
        size="icon"
        variant="ghost"
        onClick={handleCopy}
        className="absolute top-1.5 right-1.5 h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
      >
        {copied
          ? <Check className="w-3.5 h-3.5 text-green-400" />
          : <Copy className="w-3.5 h-3.5" />}
      </Button>
    </div>
  );
}

/* ─── ChainDetailDialog ──────────────────────────────────────────────── */
export function ChainDetailDialog({ chain, open, onOpenChange, onEdit, onDelete }: ChainDetailDialogProps) {
  // Bail early if no chain is selected
  if (!chain) return null;

  // Confirm deletion with a native browser dialog
  const handleDelete = () => {
    if (window.confirm(`Delete "${chain.name}"? This cannot be undone.`)) {
      onOpenChange(false); // close dialog before callback
      onDelete?.(chain.id);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Fixed-height dialog with internal scroll — prevents very tall dialogs */}
      <DialogContent className="sm:max-w-[600px] h-[85vh] flex flex-col glass rounded-2xl border-border/50 p-0 overflow-hidden">

        {/* ── Header ─────────────────────────────────────────────── */}
        <DialogHeader className="p-6 pb-4 border-b border-border/50 bg-background/50 shrink-0">
          <div className="flex items-start gap-3">
            {/* Shell icon (CMD, PowerShell, or both) */}
            <ShellIcon shell={chain.shell} />
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl leading-tight">{chain.name}</DialogTitle>
              {/* Description — whitespace-pre-wrap preserves newlines */}
              <p className="text-sm text-muted-foreground mt-0.5 whitespace-pre-wrap">{chain.description}</p>
              {/* Category badge + step count */}
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <CategoryBadge category={chain.category} />
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <ListOrdered className="w-3 h-3" /> {chain.steps.length} steps
                </span>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* ── Step list (scrollable) ──────────────────────────────── */}
        <ScrollArea className="flex-1 p-6">
          <div className="space-y-4 pb-2">
            {chain.steps.map((step, index) => (
              <div key={step.id} className="space-y-2">
                {/* Step number + prefix label */}
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  <p className="text-sm font-medium text-foreground">{step.prefix}</p>
                </div>
                {/* Command code block — indented under the step number */}
                <div className="pl-8">
                  <CopyableCommand command={step.command} />
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* ── Footer: Delete (left) + Edit (right) ───────────────── */}
        <div className="px-6 pb-6 pt-4 border-t border-border/30 flex items-center gap-3 shrink-0">
          {/* Delete — shown only when onDelete is provided */}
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
              onClick={() => { onOpenChange(false); onEdit(chain); }}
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

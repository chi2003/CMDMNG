/**
 * commands.tsx
 * The Commands page — lists all saved individual Windows commands.
 *
 * Features:
 * - Live text search with soft glow highlight (no extra padding, preserves letter spacing)
 * - Category filter dropdown
 * - Click-to-detail: clicking a card opens the DetailDialog
 * - Drag-to-reorder: the GripVertical handle triggers DnD; dragging is blocked until
 *   the pointer moves 8px (so normal clicks fall through to the detail dialog)
 * - DragOverlay: a ghost copy of the card follows the cursor during drag
 * - Animated card entrance/exit with framer-motion
 */

import { useState, useCallback } from "react";
import { useCommands, useDeleteCommand, useReorderCommands } from "@/hooks/use-commands";
import { Command } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Loader2, GripVertical } from "lucide-react";
import { CommandFormDialog } from "@/components/command-form-dialog";
import { DetailDialog } from "@/components/detail-dialog";
import { CategoryBadge } from "@/components/category-badge";
import { CategoryFilter } from "@/components/category-filter";
import { ShellIcon } from "@/components/shell-icon";
import { motion, AnimatePresence } from "framer-motion";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/* ─── highlightMatch ─────────────────────────────────────────────────── */
/**
 * Splits `text` at every occurrence of `query` (case-insensitive) and wraps
 * each matched segment in a <span> with a subtle amber glow highlight.
 *
 * Design intent:
 * - No extra horizontal padding — preserves original letter spacing.
 * - box-shadow creates a soft glow that bleeds slightly into adjacent characters,
 *   giving a natural "light wash" effect rather than a hard rectangular block.
 *
 * Returns the original text node if no query is provided.
 */
function highlightMatch(text: string, query: string) {
  if (!query.trim()) return <>{text}</>;

  // Escape special regex characters so the query is treated as a literal string
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Split on the match — capturing group keeps the matched text in the array
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));

  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          // Matched segment: subtle amber background + soft glow that bleeds outward
          <span
            key={i}
            className="bg-yellow-400/20 text-yellow-200 rounded-sm"
            style={{ boxShadow: "0 0 8px 5px rgba(250, 204, 21, 0.15)" }}
          >
            {part}
          </span>
        ) : (
          part
        )
      )}
    </>
  );
}

/* ─── CommandCard ────────────────────────────────────────────────────── */
/**
 * Renders one command as a draggable, clickable card.
 *
 * Props:
 *   cmd           — the Command object to display
 *   search        — current search query (passed to highlightMatch)
 *   onDetail      — callback when the card body is clicked (opens detail dialog)
 *   isDragOverlay — when true, renders a static "ghost" version during active drag
 *
 * Interaction split:
 *   - Clicking anywhere on the card body  → opens detail dialog
 *   - Pressing and dragging GripVertical  → activates DnD reorder
 *     (the drag handle stops click propagation so it won't accidentally open the dialog)
 */
function CommandCard({
  cmd,
  search,
  onDetail,
  isDragOverlay = false,
}: {
  cmd: Command;
  search: string;
  onDetail: (cmd: Command) => void;
  isDragOverlay?: boolean;
}) {
  // useSortable provides the DnD listeners, refs, and transform state for this item
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cmd.id });

  const style = {
    transform: CSS.Transform.toString(transform), // applies position offset during drag
    transition,
    zIndex: isDragging ? 50 : undefined,          // float above siblings while dragging
    opacity: isDragging ? 0 : 1,                  // hide original while DragOverlay is shown
  };

  // ── DragOverlay version (ghost card shown while dragging) ────────────
  if (isDragOverlay) {
    return (
      <div className="bg-card rounded-2xl p-5 border border-primary/40 shadow-2xl flex flex-col h-full relative overflow-hidden cursor-grabbing rotate-1 scale-105">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent pointer-events-none" />
        <div className="flex items-center mb-3 relative z-10 gap-3">
          <ShellIcon shell={cmd.shell} />
          <h3 className="font-semibold text-lg line-clamp-1 flex-1">{cmd.name}</h3>
          <GripVertical className="w-4 h-4 text-muted-foreground/40 shrink-0" />
        </div>
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2 flex-1 relative z-10">{cmd.description}</p>
        <div className="flex items-center pt-4 border-t border-border/30 mt-auto relative z-10">
          <CategoryBadge category={cmd.category} />
        </div>
      </div>
    );
  }

  // ── Normal sortable card ─────────────────────────────────────────────
  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <motion.div
        whileHover={!isDragging ? { y: -3, transition: { duration: 0.15 } } : {}}
        onClick={() => !isDragging && onDetail(cmd)}  // open detail unless mid-drag
        className="group bg-card rounded-2xl p-5 border border-border/50 shadow-sm hover:shadow-lg hover:border-primary/30 transition-shadow duration-300 flex flex-col h-full relative overflow-hidden cursor-pointer"
      >
        {/* Gradient overlay revealed on hover */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

        {/* Card header: shell icon + name + drag handle */}
        <div className="flex items-center mb-3 relative z-10 gap-3">
          <ShellIcon shell={cmd.shell} />
          <h3 className="font-semibold text-lg line-clamp-1 flex-1">{highlightMatch(cmd.name, search)}</h3>

          {/* Drag handle — separate from card click; stops propagation so it doesn't open the dialog */}
          <div
            {...listeners}
            onClick={e => e.stopPropagation()}
            className="p-1 rounded-lg cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground/70 hover:bg-secondary/50 transition-colors shrink-0"
            title="Drag to reorder"
          >
            <GripVertical className="w-4 h-4" />
          </div>
        </div>

        {/* Description with search highlight */}
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2 flex-1 relative z-10">
          {highlightMatch(cmd.description, search)}
        </p>

        {/* Card footer: category badge */}
        <div className="flex items-center pt-4 border-t border-border/30 mt-auto relative z-10">
          <CategoryBadge category={cmd.category} />
        </div>
      </motion.div>
    </div>
  );
}

/* ─── CommandsPage ───────────────────────────────────────────────────── */
/**
 * Main page component for the Commands section.
 *
 * State:
 *   search         — text filter applied to name + description
 *   categoryFilter — category dropdown value ("all" = no filter)
 *   formOpen       — controls the add/edit form dialog visibility
 *   editingCommand — command to pre-fill in the form (null = new)
 *   detailOpen     — controls the read-only detail dialog visibility
 *   detailCommand  — command shown in the detail dialog
 *   activeId       — id of the item currently being dragged (for DragOverlay)
 */
export default function CommandsPage() {
  const { data: commands = [], isLoading } = useCommands();
  const deleteMutation = useDeleteCommand();
  const reorderMutation = useReorderCommands();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCommand, setEditingCommand] = useState<Command | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCommand, setDetailCommand] = useState<Command | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  // PointerSensor requires 8px of movement before activating DnD,
  // ensuring short clicks always fall through to the card's onClick handler.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // Apply text and category filters to the full command list
  const filteredCommands = commands.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) || c.description.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === "all" || c.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  // ── Event handlers ───────────────────────────────────────────────────

  // Open the form dialog for a new command
  const handleAdd = () => { setEditingCommand(null); setFormOpen(true); };

  // Open the form dialog pre-filled with an existing command
  const handleEdit = (cmd: Command) => { setEditingCommand(cmd); setFormOpen(true); };

  // Open the read-only detail dialog for a command
  const handleDetail = useCallback((cmd: Command) => { setDetailCommand(cmd); setDetailOpen(true); }, []);

  // Delete a command by ID
  const handleDelete = async (id: string) => { await deleteMutation.mutateAsync(id); };

  // Record which item started dragging (drives DragOverlay)
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  /**
   * handleDragEnd — commits the reorder after a drag completes.
   * Steps:
   *  1. Find old/new positions within the *filtered* list.
   *  2. Reorder the filtered subset with arrayMove.
   *  3. Splice the reordered subset back into the full (unfiltered) list,
   *     preserving items that weren't shown in the current filter view.
   *  4. Persist via mutation.
   */
  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const filteredIds = filteredCommands.map(c => c.id);
    const oldIndex = filteredIds.indexOf(active.id as string);
    const newIndex = filteredIds.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;

    const newFiltered = arrayMove(filteredCommands, oldIndex, newIndex);
    const filteredIdSet = new Set(filteredIds);
    let fi = 0;
    const newFull = commands.map(c => filteredIdSet.has(c.id) ? newFiltered[fi++] : c);
    reorderMutation.mutate(newFull);
  };

  // The command currently being dragged (used to render DragOverlay)
  const activeCommand = activeId ? commands.find(c => c.id === activeId) : null;

  /* ── Render ─────────────────────────────────────────────────────────── */
  return (
    <div className="h-full flex flex-col p-6 lg:p-8 max-w-7xl mx-auto w-full">

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Commands</h1>
          <p className="text-muted-foreground mt-1">Manage your individual Windows commands.</p>
        </div>
        <Button onClick={handleAdd} className="rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover-elevate px-6 flex items-center justify-center">
          <Plus className="w-5 h-5 mr-2" /> New Command
        </Button>
      </div>

      {/* Search + category filter bar */}
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search commands..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-11 rounded-xl bg-card border-border/50 shadow-sm h-12 text-base focus-visible:ring-primary/20"
          />
        </div>
        <CategoryFilter value={categoryFilter} onChange={setCategoryFilter} />
      </div>

      {/* ── Content area: loading → empty state → grid ─────────────── */}
      {isLoading ? (
        // Full-page spinner while data loads from localStorage
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : filteredCommands.length === 0 ? (
        // Empty state — adapts message based on whether filters are active
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-card/30 rounded-2xl border border-dashed border-border/50">
          <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mb-4 text-muted-foreground">
            <Search className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold">No commands found</h3>
          <p className="text-muted-foreground max-w-sm mt-1 mb-4">
            {search || categoryFilter !== "all"
              ? "Try adjusting your search or category filter."
              : "Get started by adding your first reusable command."}
          </p>
          {!search && categoryFilter === "all" && (
            <Button variant="outline" onClick={handleAdd} className="rounded-xl">Add Command</Button>
          )}
        </div>
      ) : (
        // Drag-and-drop grid — DndContext wraps the entire sortable list
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={filteredCommands.map(c => c.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-max">
              <AnimatePresence>
                {filteredCommands.map((cmd) => (
                  // AnimatePresence + motion.div gives smooth enter/exit animations
                  <motion.div
                    key={cmd.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                  >
                    <CommandCard cmd={cmd} search={search} onDetail={handleDetail} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </SortableContext>

          {/* DragOverlay: renders the ghost card that follows the cursor */}
          <DragOverlay>
            {activeCommand && (
              <CommandCard cmd={activeCommand} search="" onDetail={() => {}} isDragOverlay />
            )}
          </DragOverlay>
        </DndContext>
      )}

      {/* Add / Edit form dialog */}
      <CommandFormDialog open={formOpen} onOpenChange={setFormOpen} command={editingCommand} />

      {/* Read-only detail dialog with edit + delete actions */}
      <DetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        command={detailCommand}
        onEdit={handleEdit}
        onDelete={(id) => { setDetailOpen(false); handleDelete(id); }}
      />
    </div>
  );
}

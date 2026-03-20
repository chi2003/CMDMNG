/**
 * registry.tsx
 * The Registry Manager page — for Windows Registry commands using reg.exe.
 *
 * Identical feature set to commands.tsx (search, filter, drag-to-reorder,
 * click-to-detail, DragOverlay), but:
 * - Uses registry-specific hooks (useRegistryCommands, etc.)
 * - Orange accent color scheme throughout
 * - Displays an amber safety warning banner above the card grid
 * - The add/edit form overrides the default create/update hooks with registry-
 *   specific mutations via the CommandFormDialog's onCreate/onUpdate props
 */

import { useState, useCallback } from "react";
import {
  useRegistryCommands, useDeleteRegistryCommand,
  useCreateRegistryCommand, useUpdateRegistryCommand, useReorderRegistryCommands,
} from "@/hooks/use-registry";
import { Command } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, DatabaseZap, Loader2, AlertTriangle, GripVertical } from "lucide-react";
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
 * Same soft-glow highlight as commands.tsx and chains.tsx.
 * No extra padding — original letter spacing is preserved.
 * box-shadow creates a gentle amber halo that bleeds slightly into adjacent chars.
 */
function highlightMatch(text: string, query: string) {
  if (!query.trim()) return <>{text}</>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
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

/* ─── RegistryCard ───────────────────────────────────────────────────── */
/**
 * Draggable/clickable card for a registry command.
 * Uses orange accent on hover border and overlay gradient to distinguish
 * registry cards visually from standard command cards.
 */
function RegistryCard({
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
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cmd.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0 : 1,
  };

  // ── Ghost card for DragOverlay ───────────────────────────────────────
  if (isDragOverlay) {
    return (
      <div className="bg-card rounded-2xl p-5 border border-orange-400/40 shadow-2xl flex flex-col h-full relative overflow-hidden cursor-grabbing rotate-1 scale-105">
        <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 to-transparent pointer-events-none" />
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
        onClick={() => !isDragging && onDetail(cmd)}
        className="group bg-card rounded-2xl p-5 border border-border/50 shadow-sm hover:shadow-lg hover:border-orange-400/30 transition-shadow duration-300 flex flex-col h-full relative overflow-hidden cursor-pointer"
      >
        {/* Orange-tinted gradient on hover to distinguish from blue-accent commands */}
        <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

        <div className="flex items-center mb-3 relative z-10 gap-3">
          <ShellIcon shell={cmd.shell} />
          <h3 className="font-semibold text-lg line-clamp-1 flex-1">{highlightMatch(cmd.name, search)}</h3>
          {/* Drag handle — stops click propagation */}
          <div
            {...listeners}
            onClick={e => e.stopPropagation()}
            className="p-1 rounded-lg cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground/70 hover:bg-secondary/50 transition-colors shrink-0"
            title="Drag to reorder"
          >
            <GripVertical className="w-4 h-4" />
          </div>
        </div>

        <p className="text-sm text-muted-foreground mb-4 line-clamp-2 flex-1 relative z-10">
          {highlightMatch(cmd.description, search)}
        </p>

        <div className="flex items-center pt-4 border-t border-border/30 mt-auto relative z-10">
          <CategoryBadge category={cmd.category} />
        </div>
      </motion.div>
    </div>
  );
}

/* ─── RegistryPage ───────────────────────────────────────────────────── */
/**
 * Main page component for the Registry Manager section.
 * Passes registry-specific onCreate/onUpdate callbacks to CommandFormDialog
 * so the form saves to the registryCommands store key instead of commands.
 */
export default function RegistryPage() {
  const { data: commands = [], isLoading } = useRegistryCommands();
  const deleteMutation = useDeleteRegistryCommand();
  const createMutation = useCreateRegistryCommand();
  const updateMutation = useUpdateRegistryCommand();
  const reorderMutation = useReorderRegistryCommands();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCommand, setEditingCommand] = useState<Command | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCommand, setDetailCommand] = useState<Command | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // Apply text and category filters
  const filteredCommands = commands.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) || c.description.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === "all" || c.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const handleAdd = () => { setEditingCommand(null); setFormOpen(true); };
  const handleEdit = (cmd: Command) => { setEditingCommand(cmd); setFormOpen(true); };
  const handleDetail = useCallback((cmd: Command) => { setDetailCommand(cmd); setDetailOpen(true); }, []);
  const handleDelete = async (id: string) => { await deleteMutation.mutateAsync(id); };

  const handleDragStart = (event: DragStartEvent) => { setActiveId(event.active.id as string); };

  // Reorder within filtered view and splice back into full list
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

  const activeCommand = activeId ? commands.find(c => c.id === activeId) : null;

  return (
    <div className="h-full flex flex-col p-6 lg:p-8 max-w-7xl mx-auto w-full">

      {/* Page header with orange DatabaseZap icon */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <DatabaseZap className="w-8 h-8 text-orange-400" />
            Registry Manager
          </h1>
          <p className="text-muted-foreground mt-1">Windows Registry commands using reg.exe.</p>
        </div>
        <Button onClick={handleAdd} className="rounded-xl bg-orange-500 hover:bg-orange-600 text-white border border-orange-500 hover:border-orange-300 shadow-lg shadow-orange-500/20 hover-elevate px-6 shrink-0 transition-colors flex items-center justify-center">
          <Plus className="w-5 h-5 mr-2" /> New Registry Command
        </Button>
      </div>

      {/* Search + category filter */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search registry commands..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-11 rounded-xl bg-card border-border/50 shadow-sm h-12 text-base focus-visible:ring-orange-500/20"
          />
        </div>
        <CategoryFilter value={categoryFilter} onChange={setCategoryFilter} />
      </div>

      {/* Safety warning — always visible above the grid */}
      <div className="flex items-start gap-3 mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
        <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <p className="text-sm text-amber-600 dark:text-amber-400 leading-relaxed">
          <strong>Warning:</strong> Registry modifications can affect system stability. Always back up your registry before applying changes.
        </p>
      </div>

      {/* Content: loading → empty state → DnD grid */}
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-orange-400 animate-spin" />
        </div>
      ) : filteredCommands.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-card/30 rounded-2xl border border-dashed border-border/50">
          <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mb-4 text-muted-foreground">
            <DatabaseZap className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold">No registry commands found</h3>
          <p className="text-muted-foreground max-w-sm mt-1 mb-4">
            {search || categoryFilter !== "all"
              ? "Try adjusting your search or category filter."
              : "Add your first registry command."}
          </p>
          {!search && categoryFilter === "all" && (
            <Button variant="outline" onClick={handleAdd} className="rounded-xl">Add Command</Button>
          )}
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <SortableContext items={filteredCommands.map(c => c.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-max">
              <AnimatePresence>
                {filteredCommands.map((cmd) => (
                  <motion.div key={cmd.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.2 }}>
                    <RegistryCard cmd={cmd} search={search} onDetail={handleDetail} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </SortableContext>
          <DragOverlay>
            {activeCommand && <RegistryCard cmd={activeCommand} search="" onDetail={() => {}} isDragOverlay />}
          </DragOverlay>
        </DndContext>
      )}

      {/* 
        CommandFormDialog with registry-specific mutation overrides.
        onCreate/onUpdate route saves to registryCommands instead of commands.
      */}
      <CommandFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        command={editingCommand}
        onCreate={(data) => createMutation.mutateAsync(data)}
        onUpdate={(data) => updateMutation.mutateAsync(data)}
      />

      {/* Read-only detail dialog */}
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

/**
 * chains.tsx
 * The Command Chains page — lists multi-step sequential command workflows.
 *
 * Features identical to commands.tsx:
 * - Search with soft glow highlight (no padding, natural letter spacing)
 * - Category filter
 * - Click card body → ChainDetailDialog
 * - Drag GripVertical handle → reorder
 * - DragOverlay ghost card
 * - Framer-motion enter/exit animations
 *
 * Difference from commands.tsx: cards show a step count badge and open
 * ChainDetailDialog (which renders each step individually) instead of DetailDialog.
 */

import { useState, useCallback } from "react";
import { useChains, useDeleteChain, useReorderChains } from "@/hooks/use-chains";
import { CommandChain } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Loader2, ListOrdered, GripVertical } from "lucide-react";
import { ChainFormDialog } from "@/components/chain-form-dialog";
import { ChainDetailDialog } from "@/components/chain-detail-dialog";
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
 * Wraps matched substrings in a span with a soft amber glow.
 * - No horizontal padding → original letter spacing is preserved.
 * - box-shadow bleeds slightly beyond character bounds for a gentle halo effect.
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

/* ─── ChainCard ──────────────────────────────────────────────────────── */
/**
 * Single draggable/clickable card for a CommandChain.
 * Shows shell icon, chain name, step count, description, and category badge.
 *
 * isDragOverlay=true renders a static tilted ghost card (no DnD hooks active).
 */
function ChainCard({
  chain,
  search,
  onDetail,
  isDragOverlay = false,
}: {
  chain: CommandChain;
  search: string;
  onDetail: (c: CommandChain) => void;
  isDragOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: chain.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0 : 1, // hide original; DragOverlay shows the ghost
  };

  // ── Ghost card for DragOverlay ───────────────────────────────────────
  if (isDragOverlay) {
    return (
      <div className="bg-card rounded-2xl p-5 border border-primary/40 shadow-2xl flex flex-col h-full relative overflow-hidden cursor-grabbing rotate-1 scale-105">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent pointer-events-none" />
        <div className="flex items-center mb-3 relative z-10 gap-3">
          <ShellIcon shell={chain.shell} />
          <div className="flex-1">
            <h3 className="font-semibold text-base line-clamp-1">{chain.name}</h3>
            {/* Step count badge */}
            <div className="flex items-center text-xs text-muted-foreground mt-0.5 gap-1">
              <ListOrdered className="w-3 h-3" />
              <span>{chain.steps.length} Steps</span>
            </div>
          </div>
          <GripVertical className="w-4 h-4 text-muted-foreground/40 shrink-0" />
        </div>
        <p className="text-sm text-muted-foreground mb-4 line-clamp-2 flex-1 relative z-10">{chain.description}</p>
        <div className="flex items-center pt-4 border-t border-border/30 mt-auto relative z-10">
          <CategoryBadge category={chain.category} />
        </div>
      </div>
    );
  }

  // ── Normal sortable card ─────────────────────────────────────────────
  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <motion.div
        whileHover={!isDragging ? { y: -3, transition: { duration: 0.15 } } : {}}
        onClick={() => !isDragging && onDetail(chain)}
        className="group bg-card rounded-2xl p-5 border border-border/50 shadow-sm hover:shadow-lg hover:border-primary/30 transition-shadow duration-300 flex flex-col h-full relative overflow-hidden cursor-pointer"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

        {/* Header: shell icon + name + step count + drag handle */}
        <div className="flex items-center mb-3 relative z-10 gap-3">
          <ShellIcon shell={chain.shell} />
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-base line-clamp-1">{highlightMatch(chain.name, search)}</h3>
            <div className="flex items-center text-xs text-muted-foreground mt-0.5 gap-1">
              <ListOrdered className="w-3 h-3" />
              <span>{chain.steps.length} Steps</span>
            </div>
          </div>
          {/* Drag handle — stopPropagation prevents opening the detail dialog */}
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
          {highlightMatch(chain.description, search)}
        </p>

        {/* Footer: category badge */}
        <div className="flex items-center pt-4 border-t border-border/30 mt-auto relative z-10">
          <CategoryBadge category={chain.category} />
        </div>
      </motion.div>
    </div>
  );
}

/* ─── ChainsPage ─────────────────────────────────────────────────────── */
/**
 * Main page component for the Command Chains section.
 * Mirrors the structure of CommandsPage — see that file for detailed comments
 * on shared patterns (DnD reorder, filter logic, empty state, etc.).
 */
export default function ChainsPage() {
  const { data: chains = [], isLoading } = useChains();
  const deleteMutation = useDeleteChain();
  const reorderMutation = useReorderChains();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingChain, setEditingChain] = useState<CommandChain | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailChain, setDetailChain] = useState<CommandChain | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // Filter chains by search text and selected category
  const filteredChains = chains.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(search.toLowerCase()) || c.description.toLowerCase().includes(search.toLowerCase());
    const matchesCat = categoryFilter === "all" || c.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const handleAdd = () => { setEditingChain(null); setFormOpen(true); };
  const handleEdit = (chain: CommandChain) => { setEditingChain(chain); setFormOpen(true); };
  const handleDetail = useCallback((chain: CommandChain) => { setDetailChain(chain); setDetailOpen(true); }, []);
  const handleDelete = async (id: string) => { await deleteMutation.mutateAsync(id); };

  const handleDragStart = (event: DragStartEvent) => { setActiveId(event.active.id as string); };

  // Reorder within the filtered view, then splice back into the full list
  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const filteredIds = filteredChains.map(c => c.id);
    const oldIndex = filteredIds.indexOf(active.id as string);
    const newIndex = filteredIds.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    const newFiltered = arrayMove(filteredChains, oldIndex, newIndex);
    const filteredIdSet = new Set(filteredIds);
    let fi = 0;
    const newFull = chains.map(c => filteredIdSet.has(c.id) ? newFiltered[fi++] : c);
    reorderMutation.mutate(newFull);
  };

  const activeChain = activeId ? chains.find(c => c.id === activeId) : null;

  return (
    <div className="h-full flex flex-col p-6 lg:p-8 max-w-7xl mx-auto w-full">

      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Command Chains</h1>
          <p className="text-muted-foreground mt-1">Multi-step workflows for sequential command execution.</p>
        </div>
        <Button onClick={handleAdd} className="rounded-xl bg-accent text-accent-foreground shadow-lg shadow-accent/20 hover-elevate px-6 flex items-center justify-center">
          <Plus className="w-5 h-5 mr-2" /> New Chain
        </Button>
      </div>

      {/* Search + category filter */}
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search chains..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-11 rounded-xl bg-card border-border/50 shadow-sm h-12 text-base focus-visible:ring-accent/20"
          />
        </div>
        <CategoryFilter value={categoryFilter} onChange={setCategoryFilter} />
      </div>

      {/* Content: loading → empty state → DnD grid */}
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-accent animate-spin" />
        </div>
      ) : filteredChains.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-card/30 rounded-2xl border border-dashed border-border/50">
          <div className="w-16 h-16 bg-muted rounded-2xl flex items-center justify-center mb-4 text-muted-foreground">
            <Search className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold">No chains found</h3>
          <p className="text-muted-foreground max-w-sm mt-1 mb-4">
            {search || categoryFilter !== "all"
              ? "Try adjusting your search or category filter."
              : "Create workflows to automate multiple commands in sequence."}
          </p>
          {!search && categoryFilter === "all" && (
            <Button variant="outline" onClick={handleAdd} className="rounded-xl border-accent text-accent hover:bg-accent hover:text-accent-foreground">
              Add Command Chain
            </Button>
          )}
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <SortableContext items={filteredChains.map(c => c.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 auto-rows-max">
              <AnimatePresence>
                {filteredChains.map((chain) => (
                  <motion.div key={chain.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.2 }}>
                    <ChainCard chain={chain} search={search} onDetail={handleDetail} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </SortableContext>
          <DragOverlay>
            {activeChain && <ChainCard chain={activeChain} search="" onDetail={() => {}} isDragOverlay />}
          </DragOverlay>
        </DndContext>
      )}

      {/* Chain add/edit form dialog */}
      <ChainFormDialog open={formOpen} onOpenChange={setFormOpen} chain={editingChain} />

      {/* Chain read-only detail dialog */}
      <ChainDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        chain={detailChain}
        onEdit={handleEdit}
        onDelete={(id) => { setDetailOpen(false); handleDelete(id); }}
      />
    </div>
  );
}

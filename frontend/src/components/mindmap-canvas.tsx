"use client";

import { useMemo, useRef, useState } from "react";
import {
  BookOpen,
  GripHorizontal,
  Maximize2,
  MessageSquareText,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MindNode } from "@/lib/study-materials";
import { cn } from "@/lib/utils";

type LayoutNode = {
  node: MindNode;
  depth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  totalChildren: number;
  collapsed: boolean;
};

type Edge = {
  id: string;
  from: LayoutNode;
  to: LayoutNode;
};

const NODE_W = 216;
const NODE_H = 56;
const COL_STEP = 276;
const ROW_STEP = 76;
const PAD_X = 40;
const PAD_Y = 40;

function computeMindmapLayout(
  nodes: MindNode[],
  collapsedIds: Set<string>,
  offsets: Record<string, { dx: number; dy: number }>,
): {
  items: LayoutNode[];
  edges: Edge[];
  width: number;
  height: number;
} {
  if (nodes.length === 0) {
    return { items: [], edges: [], width: 420, height: 260 };
  }

  const childrenMap = new Map<string, MindNode[]>();
  for (const n of nodes) {
    if (n.parent_id) {
      const list = childrenMap.get(n.parent_id) ?? [];
      list.push(n);
      childrenMap.set(n.parent_id, list);
    }
  }

  const root = nodes.find((n) => n.parent_id === null) ?? nodes[0];
  const items: LayoutNode[] = [];
  const edges: Edge[] = [];
  let leafIndex = 0;

  function place(node: MindNode, depth: number): LayoutNode {
    const kids = childrenMap.get(node.id) ?? [];
    const collapsed = collapsedIds.has(node.id);
    const visibleKids = collapsed ? [] : kids;

    let baseY: number;
    const childLayouts: LayoutNode[] = [];

    if (visibleKids.length === 0) {
      baseY = PAD_Y + leafIndex * ROW_STEP;
      leafIndex += 1;
    } else {
      for (const child of visibleKids) {
        childLayouts.push(place(child, depth + 1));
      }
      const firstY = childLayouts[0].y - (offsets[childLayouts[0].node.id]?.dy ?? 0);
      const lastY =
        childLayouts[childLayouts.length - 1].y -
        (offsets[childLayouts[childLayouts.length - 1].node.id]?.dy ?? 0);
      baseY = (firstY + lastY) / 2;
    }

    const offset = offsets[node.id] ?? { dx: 0, dy: 0 };
    const layout: LayoutNode = {
      node,
      depth,
      x: PAD_X + depth * COL_STEP + offset.dx,
      y: baseY + offset.dy,
      width: NODE_W,
      height: NODE_H,
      totalChildren: kids.length,
      collapsed,
    };
    items.push(layout);

    for (const c of childLayouts) {
      edges.push({ id: `${node.id}->${c.node.id}`, from: layout, to: c });
    }
    return layout;
  }

  place(root, 0);

  const maxX = Math.max(...items.map((i) => i.x + i.width), 420) + PAD_X + 60;
  const maxY = Math.max(...items.map((i) => i.y + i.height), 260) + PAD_Y + 60;
  return { items, edges, width: maxX, height: maxY };
}

function MindmapViewport({
  nodes,
  selectedId,
  onSelect,
  collapsedIds,
  onToggleCollapse,
  offsets,
  onMoveNode,
  onResetOffsets,
  onQuickRename,
  heightClass,
}: {
  nodes: MindNode[];
  selectedId: string;
  onSelect: (id: string) => void;
  collapsedIds: Set<string>;
  onToggleCollapse: (id: string) => void;
  offsets: Record<string, { dx: number; dy: number }>;
  onMoveNode: (id: string, dx: number, dy: number) => void;
  onResetOffsets: () => void;
  onQuickRename: (nodeId: string, nextLabel: string) => void;
  heightClass: string;
}) {
  const [zoom, setZoom] = useState(0.95);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineValue, setInlineValue] = useState("");

  const panDragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const nodeDragRef = useRef({
    active: false,
    captured: false,
    pointerId: -1,
    nodeId: "",
    startX: 0,
    startY: 0,
    origDx: 0,
    origDy: 0,
    moved: false,
  });

  const { items, edges, width, height } = useMemo(
    () => computeMindmapLayout(nodes, collapsedIds, offsets),
    [nodes, collapsedIds, offsets],
  );

  function handleCanvasPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-mind-node], button")) return;
    panDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    setIsPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (nodeDragRef.current.active) {
      const dxScreen = e.clientX - nodeDragRef.current.startX;
      const dyScreen = e.clientY - nodeDragRef.current.startY;
      if (!nodeDragRef.current.moved && (Math.abs(dxScreen) > 4 || Math.abs(dyScreen) > 4)) {
        nodeDragRef.current.moved = true;
        setDraggingNodeId(nodeDragRef.current.nodeId);
        if (!nodeDragRef.current.captured) {
          nodeDragRef.current.captured = true;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
      }
      if (nodeDragRef.current.moved) {
        onMoveNode(
          nodeDragRef.current.nodeId,
          Math.round(nodeDragRef.current.origDx + dxScreen / zoom),
          Math.round(nodeDragRef.current.origDy + dyScreen / zoom),
        );
      }
      return;
    }

    if (panDragRef.current.active) {
      setPan({
        x: panDragRef.current.origX + (e.clientX - panDragRef.current.startX),
        y: panDragRef.current.origY + (e.clientY - panDragRef.current.startY),
      });
    }
  }

  function handleCanvasPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (nodeDragRef.current.active) {
      const { nodeId, moved, captured } = nodeDragRef.current;
      nodeDragRef.current.active = false;
      nodeDragRef.current.captured = false;
      setDraggingNodeId(null);
      if (!moved) {
        onSelect(nodeId);
      }
      if (captured) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }
    }
    if (panDragRef.current.active) {
      panDragRef.current.active = false;
      setIsPanning(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  }

  function startNodeDrag(e: React.PointerEvent, node: MindNode) {
    if (inlineEditId === node.id) return;
    if ((e.target as HTMLElement).closest("[data-collapse-btn], [data-inline-edit-btn], input")) return;
    e.stopPropagation();

    // Double-click detection directly on pointerdown (100% reliable)
    if (e.detail >= 2) {
      setInlineEditId(node.id);
      setInlineValue(node.label);
      onSelect(node.id);
      return;
    }

    const current = offsets[node.id] ?? { dx: 0, dy: 0 };
    nodeDragRef.current = {
      active: true,
      captured: false,
      pointerId: e.pointerId,
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origDx: current.dx,
      origDy: current.dy,
      moved: false,
    };
    onSelect(node.id);
  }

  function commitInlineEdit(node: MindNode) {
    const trimmed = inlineValue.trim();
    setInlineEditId(null);
    if (trimmed && trimmed !== node.label) {
      onQuickRename(node.id, trimmed);
    }
  }

  return (
    <div
      data-mind-viewport
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-dot-paper select-none",
        heightClass,
        isPanning || draggingNodeId ? "cursor-grabbing" : "cursor-grab",
      )}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handleCanvasPointerMove}
      onPointerUp={handleCanvasPointerUp}
    >
      {/* Floating Zoom & Layout Reset Controls */}
      <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-xs backdrop-blur-xs">
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.12).toFixed(2)))}
          title="Thu nhỏ"
          aria-label="Thu nhỏ sơ đồ"
        >
          <Minus className="size-3.5" />
        </Button>
        <span className="w-10 text-center text-[11px] font-medium tabular-nums text-ink-2">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.12).toFixed(2)))}
          title="Phóng to"
          aria-label="Phóng to sơ đồ"
        >
          <Plus className="size-3.5" />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          onClick={() => {
            setZoom(0.95);
            setPan({ x: 0, y: 0 });
            onResetOffsets();
          }}
          title="Đặt lại bố cục & vị trí"
          aria-label="Đặt lại bố cục"
        >
          <RotateCcw className="size-3" />
        </Button>
      </div>

      {/* Pannable & Zoomable Stage */}
      <div
        className="relative origin-top-left"
        style={{
          width: `${width}px`,
          height: `${height}px`,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        }}
      >
        {/* Smooth Cubic Bezier Connectors (live-updated while dragging!) */}
        <svg
          width={width}
          height={height}
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {edges.map(({ id, from, to }) => {
            const x1 = from.x + from.width;
            const y1 = from.y + from.height / 2;
            const x2 = to.x;
            const y2 = to.y + to.height / 2;
            const dx = Math.max(40, Math.abs(x2 - x1) * 0.5);
            const highlighted =
              from.node.id === selectedId || to.node.id === selectedId;
            function commitInlineEdit(node: MindNode) {
    const trimmed = inlineValue.trim();
    setInlineEditId(null);
    if (trimmed && trimmed !== node.label) {
      onQuickRename(node.id, trimmed);
    }
  }

  return (
              <g key={id}>
                <path
                  d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke={highlighted ? "var(--accent)" : "var(--border-strong)"}
                  strokeOpacity={highlighted ? 0.92 : 0.35}
                  strokeWidth={highlighted ? 2.5 : 1.8}
                />
                <circle
                  cx={x2}
                  cy={y2}
                  r={3}
                  fill={highlighted ? "var(--accent)" : "var(--border-strong)"}
                  fillOpacity={highlighted ? 0.95 : 0.45}
                />
              </g>
            );
          })}
        </svg>

        {/* Draggable Interactive Nodes */}
        {items.map((item) => {
          const isSelected = item.node.id === selectedId;
          const isDragging = draggingNodeId === item.node.id;
          const isRoot = item.depth === 0;
          const isLevel1 = item.depth === 1;
          const pageNum = item.node.excerpt?.page_number;

          function commitInlineEdit(node: MindNode) {
    const trimmed = inlineValue.trim();
    setInlineEditId(null);
    if (trimmed && trimmed !== node.label) {
      onQuickRename(node.id, trimmed);
    }
  }

  return (
            <div
              key={item.node.id}
              data-mind-node
              onPointerDown={(e) => startNodeDrag(e, item.node)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setInlineEditId(item.node.id);
                setInlineValue(item.node.label);
                onSelect(item.node.id);
              }}
              style={{
                left: `${item.x}px`,
                top: `${item.y}px`,
                width: `${item.width}px`,
                minHeight: `${item.height}px`,
              }}
              className={cn(
                "group absolute flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-shadow",
                isDragging
                  ? "z-30 cursor-grabbing shadow-lg scale-[1.02]"
                  : inlineEditId === item.node.id
                    ? "z-30 cursor-text shadow-md"
                    : "z-10 cursor-grab shadow-xs hover:shadow-md",
                isRoot
                  ? "border-primary bg-primary font-semibold text-primary-foreground"
                  : isLevel1
                    ? "border-primary/40 border-l-4 border-l-primary bg-card font-semibold text-foreground"
                    : "border-border bg-card font-medium text-foreground hover:border-primary/60",
                isSelected &&
                  !isRoot &&
                  "ring-2 ring-primary ring-offset-1 ring-offset-background",
                isSelected &&
                  isRoot &&
                  "ring-2 ring-primary/50 ring-offset-2 ring-offset-background",
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                <GripHorizontal
                  className={cn(
                    "size-3.5 shrink-0 opacity-45 transition-opacity group-hover:opacity-90",
                    isRoot ? "text-primary-foreground" : "text-ink-3",
                  )}
                />
                {inlineEditId === item.node.id ? (
                  <input
                    autoFocus
                    value={inlineValue}
                    onChange={(e) => setInlineValue(e.target.value)}
                    onFocus={(e) => e.currentTarget.select()}
                    onBlur={() => commitInlineEdit(item.node)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitInlineEdit(item.node);
                      } else if (e.key === "Escape") {
                        e.preventDefault();
                        setInlineEditId(null);
                      }
                    }}
                    className={cn(
                      "w-full min-w-0 rounded border px-1.5 py-0.5 text-xs font-semibold outline-none",
                      isRoot
                        ? "border-white/50 bg-white/15 text-primary-foreground placeholder:text-white/60"
                        : "border-primary bg-background text-foreground",
                    )}
                  />
                ) : (
                  <span
                    className="line-clamp-2 leading-snug"
                    title="Nháy đúp để sửa trực tiếp"
                  >
                    {item.node.label}
                  </span>
                )}
              </div>

              {pageNum && !isRoot && inlineEditId !== item.node.id && (
                <span className="shrink-0 rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                  tr.{pageNum}
                </span>
              )}

              {inlineEditId !== item.node.id && (
                <button
                  type="button"
                  data-inline-edit-btn
                  title="Sửa tên nhánh trực tiếp"
                  onClick={(e) => {
                    e.stopPropagation();
                    setInlineEditId(item.node.id);
                    setInlineValue(item.node.label);
                    onSelect(item.node.id);
                  }}
                  className={cn(
                    "shrink-0 rounded p-1 opacity-0 transition-opacity group-hover:opacity-100",
                    isRoot
                      ? "text-primary-foreground/80 hover:bg-white/15 hover:text-primary-foreground"
                      : "text-ink-3 hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Pencil className="size-3" />
                </button>
              )}

              {/* NotebookLM-style Collapse / Expand Pill */}
              {item.totalChildren > 0 && (
                <button
                  type="button"
                  data-collapse-btn
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCollapse(item.node.id);
                  }}
                  title={
                    item.collapsed
                      ? `Mở rộng ${item.totalChildren} nhánh con`
                      : "Thu gọn nhánh con"
                  }
                  className={cn(
                    "absolute -right-3.5 z-20 grid h-6 min-w-6 place-items-center rounded-full border px-1 text-[10px] font-bold shadow-xs transition-colors",
                    item.collapsed
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-ink-2 hover:border-primary hover:text-primary",
                  )}
                >
                  {item.collapsed ? `+${item.totalChildren}` : "−"}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MindmapCanvas({
  nodes,
  onJumpPage,
  onAddChild,
  onEditNode,
  onQuickRename,
  onDeleteNode,
  onAskNode,
  busy = false,
}: {
  nodes: MindNode[];
  onJumpPage: (page: number) => void;
  onAddChild: (parentId: string) => void;
  onEditNode: (node: MindNode) => void;
  onQuickRename: (nodeId: string, nextLabel: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onAskNode: (node: MindNode) => void;
  busy?: boolean;
}) {
  const rootId = nodes.find((n) => n.parent_id === null)?.id ?? nodes[0]?.id ?? "";
  const [selectedId, setSelectedId] = useState<string>(rootId);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [offsets, setOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const selectedNode =
    nodes.find((n) => n.id === selectedId) ??
    nodes.find((n) => n.parent_id === null) ??
    nodes[0];

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleMoveNode(id: string, dx: number, dy: number) {
    setOffsets((prev) => ({ ...prev, [id]: { dx, dy } }));
  }

  const selectedPage = selectedNode?.excerpt?.page_number;

  const inspectorBar = selectedNode && (
    <div className="space-y-2.5 rounded-xl border border-border bg-secondary/45 p-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-foreground">{selectedNode.label}</div>
          {selectedNode.note ? (
            <p className="mt-1 whitespace-pre-wrap leading-relaxed text-ink-2">
              {selectedNode.note}
            </p>
          ) : (
            <p className="mt-0.5 text-ink-3">
              Chưa có ghi chú. Bấm Sửa để thêm nội dung hoặc Hỏi AI để khai sâu nhánh này.
            </p>
          )}
        </div>
        {selectedPage && (
          <button
            type="button"
            onClick={() => onJumpPage(selectedPage)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-primary/30 bg-accent px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
          >
            <BookOpen className="size-3" />
            Trang {selectedPage}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-2">
        <Button
          size="xs"
          disabled={busy}
          onClick={() => onAddChild(selectedNode.id)}
        >
          <Plus className="size-3" />
          Nhánh con
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => onAskNode(selectedNode)}
        >
          <MessageSquareText className="size-3" />
          Hỏi AI về nhánh này
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={busy}
          onClick={() => onEditNode(selectedNode)}
        >
          <Pencil className="size-3" />
          Sửa
        </Button>
        {selectedNode.parent_id !== null && (
          <Button
            size="xs"
            variant="ghost"
            className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={busy}
            onClick={() => {
              const parentId = selectedNode.parent_id;
              onDeleteNode(selectedNode.id);
              if (parentId) setSelectedId(parentId);
            }}
          >
            <Trash2 className="size-3" />
            Xóa
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-3">
        <span>Nháy đúp thẻ để sửa trực tiếp · Kéo thẻ để di chuyển · +/− đóng mở nhánh</span>
        <Button
          size="xs"
          variant="outline"
          onClick={() => setFullscreenOpen(true)}
        >
          <Maximize2 className="size-3" />
          Toàn màn hình
        </Button>
      </div>

      <MindmapViewport
        nodes={nodes}
        selectedId={selectedNode?.id ?? ""}
        onSelect={setSelectedId}
        collapsedIds={collapsedIds}
        onToggleCollapse={toggleCollapse}
        offsets={offsets}
        onMoveNode={handleMoveNode}
        onResetOffsets={() => setOffsets({})}
        onQuickRename={onQuickRename}
        heightClass="h-[360px]"
      />

      {inspectorBar}

      {/* Fullscreen Interactive Mind Map Dialog */}
      <Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
        <DialogContent className="gap-4 sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle className="font-editorial text-xl">
              Sơ đồ tư duy tương tác (kéo thả &amp; sửa trực tiếp)
            </DialogTitle>
          </DialogHeader>
          <MindmapViewport
            nodes={nodes}
            selectedId={selectedNode?.id ?? ""}
            onSelect={setSelectedId}
            collapsedIds={collapsedIds}
            onToggleCollapse={toggleCollapse}
            offsets={offsets}
            onMoveNode={handleMoveNode}
            onResetOffsets={() => setOffsets({})}
            onQuickRename={onQuickRename}
            heightClass="h-[60dvh]"
          />
          {inspectorBar}
        </DialogContent>
      </Dialog>
    </div>
  );
}

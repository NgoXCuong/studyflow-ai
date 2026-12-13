"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  GripVertical,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppSelect } from "@/components/app-select";
import { useUser } from "@/components/app-shell";
import { ErrorState, LoadingState } from "@/components/feedback";
import { MindmapCanvas } from "@/components/mindmap-canvas";
import { PdfReader } from "@/components/pdf-reader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, jsonBody } from "@/lib/api";
import { listAll } from "@/lib/courses";
import {
  documentStatus,
  type DocumentProcessing,
  type StudyDocument,
} from "@/lib/documents";
import { pickCourseCover, STUDY_PHOTOS } from "@/lib/photos";
import { difficultyLabels, type QuizListItem } from "@/lib/quizzes";
import type {
  Flashcard,
  MaterialSummary,
  MindNode,
  PDFSelection,
  StudyMaterial,
} from "@/lib/study-materials";
import { cn } from "@/lib/utils";

function stripCardForSave(card: Flashcard) {
  return {
    front: card.front,
    back: card.back,
    source_ids: card.source_ids ?? [],
    known: Boolean(card.known),
    review_streak: card.review_streak ?? 0,
    last_reviewed_at: card.last_reviewed_at ?? null,
    next_review_at: card.next_review_at ?? null,
    excerpt: card.excerpt ?? null,
  };
}

function stripNodeForSave(node: MindNode) {
  return {
    id: node.id,
    parent_id: node.parent_id ?? null,
    label: node.label,
    note: node.note ?? "",
    source_ids: node.source_ids ?? [],
    excerpt: node.excerpt ?? null,
  };
}

type Conversation = { id: string; document_id: string; title: string; updated_at: string };
type Citation = { chunk_id: string; page_number: number; title: string; content: string };
type Turn = {
  id: string;
  question: string;
  answer: string;
  citations: Citation[];
  created_at: string;
};

function ReadingRoomContent() {
  const { documentId } = useParams<{ documentId: string }>();
  const searchParams = useSearchParams();
  const { user } = useUser();

  const [doc, setDoc] = useState<StudyDocument | null>(null);
  const [siblings, setSiblings] = useState<StudyDocument[]>([]);
  const [processing, setProcessing] = useState<DocumentProcessing | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState("");
  const [page, setPage] = useState(() => Math.max(1, Number(searchParams.get("page")) || 1));
  const [selection, setSelection] = useState<PDFSelection | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Right Studio Tabs (support ?tab=cards|mindmap|quiz|qa from shared links)
  const [aiTab, setAiTab] = useState<"qa" | "cards" | "mindmap" | "quiz">(() => {
    const t = searchParams.get("tab");
    if (t === "cards" || t === "mindmap" || t === "quiz" || t === "qa") return t;
    return "qa";
  });

  // Q&A RAG state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);

  // Study Materials (Flashcards & Mindmap — supports multiple decks/maps per document)
  const [materials, setMaterials] = useState<MaterialSummary[]>([]);
  const [activeFlashcardId, setActiveFlashcardId] = useState<string>("");
  const [activeMindmapId, setActiveMindmapId] = useState<string>("");
  const [activeFlashcardMat, setActiveFlashcardMat] = useState<StudyMaterial | null>(null);
  const [activeMindmapMat, setActiveMindmapMat] = useState<StudyMaterial | null>(null);
  const [newDeckKind, setNewDeckKind] = useState<"flashcards" | "mindmap" | null>(null);
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [newDeckFirstFront, setNewDeckFirstFront] = useState("");
  const [newDeckFirstBack, setNewDeckFirstBack] = useState("");
  const [creatingDeck, setCreatingDeck] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [onlyUnknown, setOnlyUnknown] = useState(false);
  const [generatingMat, setGeneratingMat] = useState(false);

  // Quizzes state
  const [quizzes, setQuizzes] = useState<QuizListItem[]>([]);
  const [quizCount, setQuizCount] = useState(5);
  const [quizDiff, setQuizDiff] = useState<"easy" | "medium" | "hard">("medium");
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  // Selection Dialog (Flashcard / Mindmap from PDF excerpt)
  const [selectionDialogKind, setSelectionDialogKind] = useState<"flashcard" | "mindmap" | null>(null);
  const [selectionPromptText, setSelectionPromptText] = useState("");
  const [savingSelection, setSavingSelection] = useState(false);

  // Manual Flashcard Dialog (create or edit)
  const [cardDialogOpen, setCardDialogOpen] = useState(false);
  const [editingCardIdx, setEditingCardIdx] = useState<number | null>(null);
  const [cardFront, setCardFront] = useState("");
  const [cardBack, setCardBack] = useState("");
  const [cardPage, setCardPage] = useState<string>("");
  const [savingManual, setSavingManual] = useState(false);

  // Manual Mindmap Node Dialog (add child or edit)
  const [nodeDialogMode, setNodeDialogMode] = useState<"add" | "edit" | null>(null);
  const [nodeParentId, setNodeParentId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [nodeLabel, setNodeLabel] = useState("");
  const [nodeNote, setNodeNote] = useState("");
  const [nodePage, setNodePage] = useState<string>("");

  // Manual Quiz Dialog
  const [manualQuizOpen, setManualQuizOpen] = useState(false);
  const [manualQuizTitle, setManualQuizTitle] = useState("");
  const [manualQuizDiff, setManualQuizDiff] = useState<"easy" | "medium" | "hard">("medium");
  const [manualQuizTopic, setManualQuizTopic] = useState("");
  const [manualQText, setManualQText] = useState("");
  const [manualChoices, setManualChoices] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [manualCorrectIdx, setManualCorrectIdx] = useState(0);
  const [manualExplanation, setManualExplanation] = useState("");
  const [savingManualQuiz, setSavingManualQuiz] = useState(false);

  // Import from Share Code Dialog (into current document)
  const [importKind, setImportKind] = useState<"flashcards" | "mindmap" | "quiz" | null>(null);
  const [importCode, setImportCode] = useState("");
  const [importingShare, setImportingShare] = useState(false);

  async function submitImportShare(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = importCode.trim().toUpperCase();
    if (!cleaned || !importKind) return;
    setImportingShare(true);
    try {
      const shared = await api<{
        code: string;
        kind: "flashcards" | "mindmap" | "quiz";
        title: string;
        owner_name: string;
        payload: {
          cards?: { front: string; back: string; excerpt?: PDFSelection | null }[];
          nodes?: MindNode[];
          difficulty?: "easy" | "medium" | "hard";
          questions?: {
            question: string;
            choices: string[];
            correct_index: number;
            explanation: string;
            topic: string;
          }[];
        };
      }>(`/shares/${encodeURIComponent(cleaned)}`, {}, false);

      if (shared.kind !== importKind) {
        const labelMap = {
          flashcards: "Flashcard",
          mindmap: "Sơ đồ tư duy",
          quiz: "Quiz",
        };
        toast.error(
          `Mã ${cleaned} là ${labelMap[shared.kind]}, không khớp tab ${labelMap[importKind]}.`,
        );
        return;
      }

      if (importKind === "flashcards") {
        const incoming = (shared.payload.cards ?? []).map((c) =>
          stripCardForSave({
            front: c.front,
            back: c.back,
            source_ids: [],
            known: false,
            excerpt: c.excerpt ?? undefined,
          }),
        );
        if (incoming.length === 0) {
          toast.error("Mã chia sẻ không có thẻ Flashcard nào.");
          return;
        }
        const created = await api<StudyMaterial>(
          `/documents/${documentId}/study-materials`,
          jsonBody({
            kind: "flashcards",
            title: `${shared.title} (từ ${shared.owner_name})`,
            content: { cards: incoming.slice(0, 50), nodes: [] },
          }),
        );
        setMaterials((prev) => [created, ...prev]);
        setActiveFlashcardId(created.id);
        setActiveFlashcardMat(created);
        setCardIdx(0);
        setCardFlipped(false);
        toast.success(`Đã nhập bộ Flashcard mới (${incoming.length} thẻ) từ ${shared.owner_name}!`);
      } else if (importKind === "mindmap") {
        const incoming = (shared.payload.nodes ?? []).slice(0, 30).map((n) =>
          stripNodeForSave({
            id: n.id,
            parent_id: n.parent_id ?? null,
            label: n.label,
            note: n.note ?? "",
            source_ids: [],
            excerpt: n.excerpt ?? undefined,
          }),
        );
        if (incoming.length === 0) {
          toast.error("Mã chia sẻ không có nhánh Sơ đồ nào.");
          return;
        }
        const created = await api<StudyMaterial>(
          `/documents/${documentId}/study-materials`,
          jsonBody({
            kind: "mindmap",
            title: `${shared.title} (từ ${shared.owner_name})`,
            content: { cards: [], nodes: incoming },
          }),
        );
        setMaterials((prev) => [created, ...prev]);
        setActiveMindmapId(created.id);
        setActiveMindmapMat(created);
        toast.success(`Đã nhập Sơ đồ tư duy mới từ ${shared.owner_name}!`);
      } else {
        const qs = (shared.payload.questions ?? []).slice(0, 20);
        if (qs.length === 0) {
          toast.error("Mã chia sẻ không có câu hỏi Quiz nào.");
          return;
        }
        const created = await api<QuizListItem>(
          `/documents/${documentId}/quizzes/manual`,
          jsonBody({
            title: `${shared.title} (từ ${shared.owner_name})`,
            difficulty: shared.payload.difficulty ?? "medium",
            questions: qs.map((q) => ({
              question: q.question,
              choices: q.choices,
              correct_index: q.correct_index,
              explanation: q.explanation,
              topic: q.topic,
              source_ids: [],
            })),
          }),
        );
        setQuizzes((prev) => [{ ...created, question_count: qs.length }, ...prev]);
        toast.success(`Đã nhập bộ Quiz (${qs.length} câu) từ ${shared.owner_name}!`);
      }

      setImportKind(null);
      setImportCode("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setImportingShare(false);
    }
  }

  // Share Dialog (Flashcard, Mindmap, Quiz)
  const [shareState, setShareState] = useState<{
    kind: "flashcards" | "mindmap" | "quiz";
    code: string;
    title: string;
    url: string;
    markdown: string;
    fileName: string;
    qrDataUrl: string;
  } | null>(null);

  async function openShareDialog(
    kind: "flashcards" | "mindmap" | "quiz",
    quizItem?: QuizListItem,
  ) {
    const origin = window.location.origin;
    let resourceId = "";
    let title = "";
    let markdown = "";
    let fileName = "studyflow-share.md";

    if (kind === "flashcards") {
      if (!activeFlashcardMat || activeFlashcardMat.content.cards.length === 0) {
        toast.warning("Chưa có thẻ Flashcard nào để chia sẻ.");
        return;
      }
      resourceId = activeFlashcardMat.id;
      title = activeFlashcardMat.title;
      fileName = `flashcards-${doc?.title ?? "tai-lieu"}.md`;
    } else if (kind === "mindmap") {
      if (!activeMindmapMat || activeMindmapMat.content.nodes.length === 0) {
        toast.warning("Chưa có Sơ đồ tư duy nào để chia sẻ.");
        return;
      }
      resourceId = activeMindmapMat.id;
      title = activeMindmapMat.title;
      fileName = `so-do-tu-duy-${doc?.title ?? "tai-lieu"}.md`;
    } else if (quizItem) {
      resourceId = quizItem.id;
      title = quizItem.title;
      fileName = `quiz-${quizItem.title}.md`;
    } else {
      return;
    }

    let code = "";
    try {
      const created = await api<{ code: string }>(
        "/shares",
        jsonBody({ kind, resource_id: resourceId }),
      );
      code = created.code;
    } catch (err) {
      toast.error(errorMessage(err));
      return;
    }

    const url = `${origin}/shared/${code}`;

    if (kind === "flashcards" && activeFlashcardMat) {
      markdown = [
        `# ${title}`,
        `Mã chia sẻ: ${code} · Liên kết: ${url}`,
        "",
        ...activeFlashcardMat.content.cards.map(
          (c, i) =>
            `## Thẻ ${i + 1}${c.excerpt ? ` (Trang ${c.excerpt.page_number})` : ""}\n- **Câu hỏi:** ${c.front}\n- **Đáp án:** ${c.back}`,
        ),
      ].join("\n\n");
    } else if (kind === "mindmap" && activeMindmapMat) {
      const byParent = new Map<string | null, MindNode[]>();
      for (const n of activeMindmapMat.content.nodes) {
        const list = byParent.get(n.parent_id ?? null) ?? [];
        list.push(n);
        byParent.set(n.parent_id ?? null, list);
      }
      const lines: string[] = [`# ${title}`, `Mã chia sẻ: ${code} · Liên kết: ${url}`, ""];
      function walk(parentId: string | null, depth: number) {
        for (const node of byParent.get(parentId) ?? []) {
          const indent = "  ".repeat(depth);
          const pageTag = node.excerpt ? ` *(Trang ${node.excerpt.page_number})*` : "";
          const notePart = node.note ? ` — ${node.note}` : "";
          lines.push(`${indent}- **${node.label}**${pageTag}${notePart}`);
          walk(node.id, depth + 1);
        }
      }
      walk(null, 0);
      markdown = lines.join("\n");
    } else if (quizItem) {
      markdown = `# ${quizItem.title}\n- Mã chia sẻ: ${code}\n- Độ khó: ${difficultyLabels[quizItem.difficulty]}\n- Số câu: ${quizItem.question_count ?? "—"}\n- Liên kết làm bài: ${url}`;
    }

    let qrDataUrl = "";
    try {
      const QRCode = await import("qrcode");
      qrDataUrl = await QRCode.toDataURL(url, { width: 200, margin: 1 });
    } catch {
      qrDataUrl = "";
    }

    setShareState({ kind, code, title, url, markdown, fileName, qrDataUrl });
  }

  function downloadShareMarkdown() {
    if (!shareState) return;
    const blob = new Blob([shareState.markdown], {
      type: "text/markdown;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = shareState.fileName.replace(/[\\/:*?"<>|]+/g, "_");
    a.click();
    URL.revokeObjectURL(href);
    toast.success("Đã tải xuống tệp Markdown.");
  }

  // Resizable Right AI Studio Pane
  const [studioWidth, setStudioWidth] = useState<number>(() => {
    if (typeof window === "undefined") return 420;
    const saved = Number(window.localStorage.getItem("studyflow-studio-width"));
    return Number.isFinite(saved) && saved >= 320 && saved <= 860 ? saved : 420;
  });
  const [draggingSplit, setDraggingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!draggingSplit) return;
    function onPointerMove(e: PointerEvent) {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const maxWidth = Math.max(460, Math.min(860, rect.width - 520));
      const next = Math.round(
        Math.min(maxWidth, Math.max(320, rect.right - e.clientX)),
      );
      setStudioWidth(next);
    }
    function onPointerUp() {
      setDraggingSplit(false);
      window.localStorage.setItem("studyflow-studio-width", String(studioWidth));
    }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [draggingSplit, studioWidth]);

  const loadCore = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [d, proc, convs, flashcardMats, mindmapMats, qzs] = await Promise.all([
        api<StudyDocument>(`/documents/${documentId}`),
        api<DocumentProcessing>(`/documents/${documentId}/processing`).catch(() => null),
        listAll<Conversation>(`/documents/${documentId}/conversations`).catch(() => []),
        listAll<MaterialSummary>(`/documents/${documentId}/study-materials?kind=flashcards`).catch(() => []),
        listAll<MaterialSummary>(`/documents/${documentId}/study-materials?kind=mindmap`).catch(() => []),
        listAll<QuizListItem>(`/documents/${documentId}/quizzes`).catch(() => []),
      ]);
      setDoc(d);
      setProcessing(proc);
      setConversations(convs);
      if (convs.length > 0) setActiveConvId((prev) => prev || convs[0].id);
      setMaterials([...flashcardMats, ...mindmapMats]);
      setQuizzes(qzs);

      // Load sibling documents in same course
      listAll<StudyDocument>(`/courses/${d.course_id}/documents`)
        .then(setSiblings)
        .catch(() => {});

      // Load PDF file via authenticated cookie fetch
      const blob = await api<Blob>(`/documents/${documentId}/file`, {}, true, "blob");
      setPdfBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    const t = setTimeout(() => void loadCore(), 0);
    return () => {
      clearTimeout(t);
      setPdfBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return "";
      });
    };
  }, [loadCore]);

  // Load turns for active conversation
  useEffect(() => {
    if (!activeConvId) return;
    let active = true;
    api<{ turns: Turn[] }>(`/conversations/${activeConvId}`)
      .then((data) => {
        if (active) setTurns(data.turns ?? []);
      })
      .catch(() => {
        if (active) setTurns([]);
      });
    return () => {
      active = false;
    };
  }, [activeConvId]);

  // Sync default active flashcard / mindmap IDs when materials load
  useEffect(() => {
    const fcList = materials.filter((m) => m.kind === "flashcards");
    if (fcList.length === 0) {
      setActiveFlashcardId("");
      setActiveFlashcardMat(null);
    } else if (!fcList.some((m) => m.id === activeFlashcardId)) {
      setActiveFlashcardId(fcList[0].id);
    }

    const mmList = materials.filter((m) => m.kind === "mindmap");
    if (mmList.length === 0) {
      setActiveMindmapId("");
      setActiveMindmapMat(null);
    } else if (!mmList.some((m) => m.id === activeMindmapId)) {
      setActiveMindmapId(mmList[0].id);
    }
  }, [materials, activeFlashcardId, activeMindmapId]);

  // Load details for selected flashcard deck
  useEffect(() => {
    if (!activeFlashcardId) return;
    let active = true;
    api<StudyMaterial>(`/study-materials/${activeFlashcardId}`)
      .then((m) => {
        if (active) {
          setActiveFlashcardMat(m);
          setCardIdx(0);
          setCardFlipped(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeFlashcardId]);

  // Load details for selected mindmap
  useEffect(() => {
    if (!activeMindmapId) return;
    let active = true;
    api<StudyMaterial>(`/study-materials/${activeMindmapId}`)
      .then((m) => {
        if (active) setActiveMindmapMat(m);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeMindmapId]);

  function openNewDeckDialog(kind: "flashcards" | "mindmap") {
    const count = materials.filter((m) => m.kind === kind).length + 1;
    setNewDeckKind(kind);
    setNewDeckTitle(
      kind === "flashcards"
        ? `Bộ Flashcard #${count} — ${doc?.title ?? "Tài liệu"}`
        : `Sơ đồ tư duy #${count} — ${doc?.title ?? "Tài liệu"}`,
    );
    setNewDeckFirstFront("");
    setNewDeckFirstBack("");
  }

  async function submitNewDeck(e: React.FormEvent) {
    e.preventDefault();
    if (!newDeckKind || !newDeckTitle.trim()) return;
    setCreatingDeck(true);
    try {
      if (newDeckKind === "flashcards") {
        const front = newDeckFirstFront.trim() || "Khái niệm đầu tiên";
        const back = newDeckFirstBack.trim() || "Nhấn biểu tượng bút chì để chỉnh sửa nội dung thẻ này.";
        const created = await api<StudyMaterial>(
          `/documents/${documentId}/study-materials`,
          jsonBody({
            kind: "flashcards",
            title: newDeckTitle.trim(),
            content: {
              cards: [
                stripCardForSave({
                  front,
                  back,
                  source_ids: [],
                  known: false,
                }),
              ],
              nodes: [],
            },
          }),
        );
        setMaterials((prev) => [created, ...prev]);
        setActiveFlashcardId(created.id);
        setActiveFlashcardMat(created);
        setCardIdx(0);
        setCardFlipped(false);
        toast.success(`Đã tạo bộ Flashcard "${created.title}".`);
      } else {
        const rootLabel = newDeckFirstFront.trim() || newDeckTitle.trim();
        const created = await api<StudyMaterial>(
          `/documents/${documentId}/study-materials`,
          jsonBody({
            kind: "mindmap",
            title: newDeckTitle.trim(),
            content: {
              cards: [],
              nodes: [
                {
                  id: "root",
                  parent_id: null,
                  label: rootLabel,
                  note: newDeckFirstBack.trim(),
                  source_ids: [],
                  excerpt: null,
                },
              ],
            },
          }),
        );
        setMaterials((prev) => [created, ...prev]);
        setActiveMindmapId(created.id);
        setActiveMindmapMat(created);
        toast.success(`Đã tạo Sơ đồ mới "${created.title}".`);
      }
      setNewDeckKind(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreatingDeck(false);
    }
  }

  async function deleteActiveMaterial(kind: "flashcards" | "mindmap") {
    const target = kind === "flashcards" ? activeFlashcardMat : activeMindmapMat;
    if (!target) return;
    try {
      await api(`/study-materials/${target.id}`, { method: "DELETE" });
      setMaterials((prev) => prev.filter((m) => m.id !== target.id));
      toast.success(
        kind === "flashcards" ? "Đã xóa bộ Flashcard." : "Đã xóa Sơ đồ tư duy.",
      );
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function retryProcessing() {
    try {
      await api(`/documents/${documentId}/processing/retry`, { method: "POST" });
      toast.success("Đã đưa tài liệu vào hàng đợi xử lý lại.");
      await loadCore();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function askQuestion(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || !doc) return;
    setAsking(true);
    try {
      let convId = activeConvId;
      if (!convId) {
        const created = await api<Conversation>(
          `/documents/${documentId}/conversations`,
          jsonBody({ title: q.slice(0, 60) }),
        );
        convId = created.id;
        setConversations((prev) => [created, ...prev]);
        setActiveConvId(convId);
      }
      const turn = await api<Turn>(
        `/conversations/${convId}/turns`,
        jsonBody({ question: q }),
      );
      setTurns((prev) => [...prev, turn]);
      setQuestion("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setAsking(false);
    }
  }

  async function newConversation() {
    try {
      const created = await api<Conversation>(
        `/documents/${documentId}/conversations`,
        jsonBody({ title: "Cuộc hội thoại mới" }),
      );
      setConversations((prev) => [created, ...prev]);
      setActiveConvId(created.id);
      setTurns([]);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function deleteConversation(id: string) {
    try {
      await api(`/conversations/${id}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConvId === id) setActiveConvId("");
      toast.success("Đã xóa hội thoại.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function generateMaterial(kind: "flashcards" | "mindmap") {
    setGeneratingMat(true);
    try {
      const created = await api<StudyMaterial>(
        `/documents/${documentId}/study-materials/generate`,
        jsonBody({
          kind,
          title:
            kind === "flashcards"
              ? `Flashcard AI — ${doc?.title ?? "Tài liệu"}`
              : `Sơ đồ AI — ${doc?.title ?? "Tài liệu"}`,
          count: 6,
        }),
      );
      setMaterials((prev) => [created, ...prev]);
      if (kind === "flashcards") {
        setActiveFlashcardId(created.id);
        setActiveFlashcardMat(created);
        setCardIdx(0);
        setCardFlipped(false);
      } else {
        setActiveMindmapId(created.id);
        setActiveMindmapMat(created);
      }
      toast.success(
        kind === "flashcards" ? "Đã tạo bộ Flashcard bằng AI." : "Đã tạo Sơ đồ tư duy bằng AI.",
      );
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setGeneratingMat(false);
    }
  }

  function openSelectionDialog(kind: "flashcard" | "mindmap") {
    if (!selection) return;
    setSelectionPromptText(
      kind === "flashcard"
        ? "Nội dung chính của đoạn này là gì?"
        : "Ý chính mới",
    );
    setSelectionDialogKind(kind);
  }

  async function submitSelectionDialog(e: React.FormEvent) {
    e.preventDefault();
    if (!selection || !selectionDialogKind || !selectionPromptText.trim()) return;
    setSavingSelection(true);
    try {
      if (selectionDialogKind === "flashcard") {
        const front = selectionPromptText.trim();
        const newCard: Flashcard = {
          front,
          back: selection.text,
          source_ids: [],
          known: false,
          excerpt: selection,
        };
        if (activeFlashcardMat) {
          const nextCards = [
            stripCardForSave(newCard),
            ...activeFlashcardMat.content.cards.map(stripCardForSave),
          ];
          const updated = await api<StudyMaterial>(
            `/study-materials/${activeFlashcardMat.id}`,
            {
              ...jsonBody({
                kind: "flashcards",
                title: activeFlashcardMat.title,
                content: { cards: nextCards, nodes: [] },
              }),
              method: "PUT",
            },
          );
          setActiveFlashcardMat(updated);
        } else {
          const created = await api<StudyMaterial>(
            `/documents/${documentId}/study-materials`,
            jsonBody({
              kind: "flashcards",
              title: `Flashcard — ${doc?.title ?? "Tài liệu"}`,
              content: {
                cards: [stripCardForSave(newCard)],
                nodes: [],
              },
            }),
          );
          setMaterials((prev) => [created, ...prev]);
          setActiveFlashcardMat(created);
        }
        setCardIdx(0);
        setCardFlipped(false);
        setAiTab("cards");
        toast.success("Đã tạo Flashcard từ đoạn văn bản đã chọn.");
      } else {
        const label = selectionPromptText.trim();
        const newNode: MindNode = {
          id: `node-${Date.now()}`,
          parent_id: activeMindmapMat?.content.nodes[0]?.id ?? "root",
          label,
          note: selection.text,
          source_ids: [],
          excerpt: selection,
        };
        if (activeMindmapMat) {
          const nextNodes = [
            ...activeMindmapMat.content.nodes.map(stripNodeForSave),
            stripNodeForSave(newNode),
          ];
          const updated = await api<StudyMaterial>(
            `/study-materials/${activeMindmapMat.id}`,
            {
              ...jsonBody({
                kind: "mindmap",
                title: activeMindmapMat.title,
                content: { cards: [], nodes: nextNodes },
              }),
              method: "PUT",
            },
          );
          setActiveMindmapMat(updated);
        } else {
          const created = await api<StudyMaterial>(
            `/documents/${documentId}/study-materials`,
            jsonBody({
              kind: "mindmap",
              title: `Sơ đồ — ${doc?.title ?? "Tài liệu"}`,
              content: {
                cards: [],
                nodes: [
                  {
                    id: "root",
                    parent_id: null,
                    label: doc?.title ?? "Chủ đề chính",
                    note: "",
                    source_ids: [],
                    excerpt: null,
                  },
                  stripNodeForSave({ ...newNode, parent_id: "root" }),
                ],
              },
            }),
          );
          setMaterials((prev) => [created, ...prev]);
          setActiveMindmapMat(created);
        }
        setAiTab("mindmap");
        toast.success("Đã thêm nhánh vào Sơ đồ tư duy.");
      }
      setSelectionDialogKind(null);
      setSelection(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingSelection(false);
    }
  }

  // ==================== MANUAL FLASHCARD HANDLERS ====================
  function openCreateCardDialog() {
    setEditingCardIdx(null);
    setCardFront("");
    setCardBack("");
    setCardPage(String(page));
    setCardDialogOpen(true);
  }

  function openEditCardDialog(idx: number) {
    const card = activeFlashcardMat?.content.cards[idx];
    if (!card) return;
    setEditingCardIdx(idx);
    setCardFront(card.front);
    setCardBack(card.back);
    setCardPage(card.excerpt ? String(card.excerpt.page_number) : "");
    setCardDialogOpen(true);
  }

  async function saveManualCard(e: React.FormEvent) {
    e.preventDefault();
    if (!cardFront.trim() || !cardBack.trim()) return;
    setSavingManual(true);
    try {
      const pageNum = Number(cardPage);
      const excerpt: PDFSelection | null =
        Number.isInteger(pageNum) && pageNum >= 1
          ? { page_number: pageNum, text: cardBack.trim().slice(0, 400) }
          : null;

      if (activeFlashcardMat) {
        const nextCards = activeFlashcardMat.content.cards.map(stripCardForSave);
        if (editingCardIdx !== null && nextCards[editingCardIdx]) {
          nextCards[editingCardIdx] = {
            ...nextCards[editingCardIdx],
            front: cardFront.trim(),
            back: cardBack.trim(),
            excerpt,
          };
        } else {
          nextCards.unshift(
            stripCardForSave({
              front: cardFront.trim(),
              back: cardBack.trim(),
              source_ids: [],
              known: false,
              excerpt: excerpt ?? undefined,
            }),
          );
        }
        const updated = await api<StudyMaterial>(
          `/study-materials/${activeFlashcardMat.id}`,
          {
            ...jsonBody({
              kind: "flashcards",
              title: activeFlashcardMat.title,
              content: { cards: nextCards, nodes: [] },
            }),
            method: "PUT",
          },
        );
        setActiveFlashcardMat(updated);
        if (editingCardIdx === null) {
          setCardIdx(0);
          setCardFlipped(false);
        }
        toast.success(editingCardIdx !== null ? "Đã cập nhật thẻ." : "Đã thêm Flashcard mới.");
      } else {
        const created = await api<StudyMaterial>(
          `/documents/${documentId}/study-materials`,
          jsonBody({
            kind: "flashcards",
            title: `Flashcard — ${doc?.title ?? "Tài liệu"}`,
            content: {
              cards: [
                stripCardForSave({
                  front: cardFront.trim(),
                  back: cardBack.trim(),
                  source_ids: [],
                  known: false,
                  excerpt: excerpt ?? undefined,
                }),
              ],
              nodes: [],
            },
          }),
        );
        setMaterials((prev) => [created, ...prev]);
        setActiveFlashcardMat(created);
        setCardIdx(0);
        setCardFlipped(false);
        toast.success("Đã tạo bộ Flashcard thủ công.");
      }
      setCardDialogOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingManual(false);
    }
  }

  async function deleteCardAt(idx: number) {
    if (!activeFlashcardMat) return;
    if (activeFlashcardMat.content.cards.length <= 1) {
      try {
        await api(`/study-materials/${activeFlashcardMat.id}`, { method: "DELETE" });
        setMaterials((prev) => prev.filter((m) => m.id !== activeFlashcardMat.id));
        setActiveFlashcardMat(null);
        setCardIdx(0);
        toast.success("Đã xóa thẻ cuối cùng.");
      } catch (err) {
        toast.error(errorMessage(err));
      }
      return;
    }
    try {
      const nextCards = activeFlashcardMat.content.cards
        .filter((_, i) => i !== idx)
        .map(stripCardForSave);
      const updated = await api<StudyMaterial>(
        `/study-materials/${activeFlashcardMat.id}`,
        {
          ...jsonBody({
            kind: "flashcards",
            title: activeFlashcardMat.title,
            content: { cards: nextCards, nodes: [] },
          }),
          method: "PUT",
        },
      );
      setActiveFlashcardMat(updated);
      setCardIdx((i) => Math.max(0, Math.min(i, nextCards.length - 1)));
      setCardFlipped(false);
      toast.success("Đã xóa thẻ.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  // ==================== MANUAL MINDMAP HANDLERS (NotebookLM mode) ====================
  function openAddNodeDialog(parentId: string | null) {
    setNodeDialogMode("add");
    setNodeParentId(parentId);
    setEditingNodeId(null);
    setNodeLabel("");
    setNodeNote("");
    setNodePage(String(page));
  }

  function openEditNodeDialog(node: MindNode) {
    setNodeDialogMode("edit");
    setNodeParentId(node.parent_id);
    setEditingNodeId(node.id);
    setNodeLabel(node.label);
    setNodeNote(node.note ?? "");
    setNodePage(node.excerpt ? String(node.excerpt.page_number) : "");
  }

  async function saveManualNode(e: React.FormEvent) {
    e.preventDefault();
    if (!nodeLabel.trim()) return;
    setSavingManual(true);
    try {
      const pageNum = Number(nodePage);
      const excerpt: PDFSelection | null =
        Number.isInteger(pageNum) && pageNum >= 1 && nodeNote.trim()
          ? { page_number: pageNum, text: nodeNote.trim().slice(0, 400) }
          : null;

      if (activeMindmapMat) {
        let nextNodes = activeMindmapMat.content.nodes.map(stripNodeForSave);
        if (nodeDialogMode === "edit" && editingNodeId) {
          nextNodes = nextNodes.map((n) =>
            n.id === editingNodeId
              ? {
                  ...n,
                  label: nodeLabel.trim(),
                  note: nodeNote.trim(),
                  excerpt: excerpt ?? n.excerpt,
                }
              : n,
          );
        } else {
          const rootId =
            nextNodes.find((n) => n.parent_id === null)?.id ?? nextNodes[0]?.id ?? "root";
          nextNodes.push({
            id: `node-${Date.now()}`,
            parent_id: nodeParentId ?? rootId,
            label: nodeLabel.trim(),
            note: nodeNote.trim(),
            source_ids: [],
            excerpt,
          });
        }
        const updated = await api<StudyMaterial>(
          `/study-materials/${activeMindmapMat.id}`,
          {
            ...jsonBody({
              kind: "mindmap",
              title: activeMindmapMat.title,
              content: { cards: [], nodes: nextNodes },
            }),
            method: "PUT",
          },
        );
        setActiveMindmapMat(updated);
        toast.success(
          nodeDialogMode === "edit" ? "Đã cập nhật nhánh sơ đồ." : "Đã thêm nhánh mới.",
        );
      } else {
        const created = await api<StudyMaterial>(
          `/documents/${documentId}/study-materials`,
          jsonBody({
            kind: "mindmap",
            title: `Sơ đồ — ${doc?.title ?? "Tài liệu"}`,
            content: {
              cards: [],
              nodes: [
                {
                  id: "root",
                  parent_id: null,
                  label: doc?.title ?? "Chủ đề chính",
                  note: "",
                  source_ids: [],
                  excerpt: null,
                },
                {
                  id: `node-${Date.now()}`,
                  parent_id: "root",
                  label: nodeLabel.trim(),
                  note: nodeNote.trim(),
                  source_ids: [],
                  excerpt,
                },
              ],
            },
          }),
        );
        setMaterials((prev) => [created, ...prev]);
        setActiveMindmapMat(created);
        toast.success("Đã tạo Sơ đồ tư duy thủ công.");
      }
      setNodeDialogMode(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingManual(false);
    }
  }

  async function deleteMindmapNode(nodeId: string) {
    if (!activeMindmapMat) return;
    // Remove node and all its descendants
    const toDelete = new Set<string>([nodeId]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const n of activeMindmapMat.content.nodes) {
        if (n.parent_id && toDelete.has(n.parent_id) && !toDelete.has(n.id)) {
          toDelete.add(n.id);
          grew = true;
        }
      }
    }
    const nextNodes = activeMindmapMat.content.nodes
      .filter((n) => !toDelete.has(n.id))
      .map(stripNodeForSave);
    if (nextNodes.length === 0) return;

    setSavingManual(true);
    try {
      const updated = await api<StudyMaterial>(
        `/study-materials/${activeMindmapMat.id}`,
        {
          ...jsonBody({
            kind: "mindmap",
            title: activeMindmapMat.title,
            content: { cards: [], nodes: nextNodes },
          }),
          method: "PUT",
        },
      );
      setActiveMindmapMat(updated);
      toast.success("Đã xóa nhánh khỏi sơ đồ.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingManual(false);
    }
  }

  async function quickRenameMindmapNode(nodeId: string, nextLabel: string) {
    if (!activeMindmapMat || !nextLabel.trim()) return;
    const nextNodes = activeMindmapMat.content.nodes
      .map(stripNodeForSave)
      .map((n) => (n.id === nodeId ? { ...n, label: nextLabel.trim() } : n));
    setSavingManual(true);
    try {
      const updated = await api<StudyMaterial>(
        `/study-materials/${activeMindmapMat.id}`,
        {
          ...jsonBody({
            kind: "mindmap",
            title: activeMindmapMat.title,
            content: { cards: [], nodes: nextNodes },
          }),
          method: "PUT",
        },
      );
      setActiveMindmapMat(updated);
      toast.success("Đã lưu tên nhánh.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingManual(false);
    }
  }

  function askAboutMindmapNode(node: MindNode) {
    const prompt = `Giải thích chi tiết và nêu các ý chính trong tài liệu về chủ đề "${node.label}"${node.note ? ` (ngữ cảnh: ${node.note.slice(0, 120)})` : ""}.`;
    setQuestion(prompt);
    setAiTab("qa");
    toast.success(`Đã chuẩn bị câu hỏi cho nhánh "${node.label}" — bấm Gửi để hỏi AI.`);
  }

  // ==================== MANUAL QUIZ HANDLER ====================
  function openManualQuizDialog() {
    setManualQuizTitle(`Quiz tự soạn — ${doc?.title ?? "Tài liệu"}`);
    setManualQuizDiff("medium");
    setManualQuizTopic(doc?.title ?? "Chủ đề chính");
    setManualQText("");
    setManualChoices(["", "", "", ""]);
    setManualCorrectIdx(0);
    setManualExplanation("");
    setManualQuizOpen(true);
  }

  async function submitManualQuiz(e: React.FormEvent) {
    e.preventDefault();
    const cleanedChoices = manualChoices.map((c) => c.trim());
    if (
      !manualQuizTitle.trim() ||
      !manualQText.trim() ||
      cleanedChoices.some((c) => !c)
    ) {
      toast.error("Vui lòng nhập đầy đủ tiêu đề, câu hỏi và 4 lựa chọn.");
      return;
    }
    if (new Set(cleanedChoices.map((c) => c.toLowerCase())).size !== 4) {
      toast.error("4 lựa chọn phải khác nhau.");
      return;
    }
    setSavingManualQuiz(true);
    try {
      const created = await api<QuizListItem>(
        `/documents/${documentId}/quizzes/manual`,
        jsonBody({
          title: manualQuizTitle.trim(),
          difficulty: manualQuizDiff,
          questions: [
            {
              question: manualQText.trim(),
              choices: cleanedChoices,
              correct_index: manualCorrectIdx,
              explanation:
                manualExplanation.trim() || "Đáp án đúng theo nội dung tài liệu.",
              topic: manualQuizTopic.trim() || doc?.title || "Tổng hợp",
              source_ids: [],
            },
          ],
        }),
      );
      setQuizzes((prev) => [{ ...created, question_count: 1 }, ...prev]);
      setManualQuizOpen(false);
      toast.success("Đã tạo bộ Quiz thủ công! Bấm vào bộ Quiz để thêm câu hoặc phát hành.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingManualQuiz(false);
    }
  }

  async function markCardKnown(indexInAll: number, known: boolean) {
    if (!activeFlashcardMat) return;
    try {
      const updated = await api<StudyMaterial>(
        `/study-materials/${activeFlashcardMat.id}/cards/${indexInAll}`,
        {
          ...jsonBody({ known }),
          method: "PATCH",
        },
      );
      setActiveFlashcardMat(updated);
      toast.success(known ? "Đã đánh dấu: Đã nhớ" : "Đã giữ thẻ trong danh sách cần ôn");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function generateQuiz(e: React.FormEvent) {
    e.preventDefault();
    setGeneratingQuiz(true);
    try {
      const created = await api<QuizListItem>(
        `/documents/${documentId}/quizzes`,
        jsonBody({
          title: `Quiz — ${doc?.title ?? "Tài liệu"}`,
          question_count: quizCount,
          difficulty: quizDiff,
        }),
      );
      setQuizzes((prev) => [created, ...prev]);
      toast.success("Đã tạo bộ quiz nháp bằng AI.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setGeneratingQuiz(false);
    }
  }

  if (loading) return <LoadingState label="Đang mở phòng đọc tài liệu..." />;
  if (error || !doc) return <ErrorState message={error || "Không tìm thấy tài liệu."} retry={loadCore} />;

  const allCards = activeFlashcardMat?.content.cards ?? [];
  const visibleCards = onlyUnknown
    ? allCards.map((c, idx) => ({ card: c, idx })).filter((item) => !item.card.known)
    : allCards.map((c, idx) => ({ card: c, idx }));
  const currentCardEntry = visibleCards[cardIdx % Math.max(1, visibleCards.length)];

  return (
    <div
      ref={splitContainerRef}
      style={{ ["--studio-w" as string]: `${studioWidth}px` }}
      className={cn(
        "flex min-h-0 flex-1 flex-col lg:h-[calc(100dvh-60px)] lg:flex-row lg:overflow-hidden",
        draggingSplit && "select-none cursor-col-resize",
      )}
    >
      {/* Column 1: Document Rail */}
      <aside className="hidden w-[240px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-border bg-card p-3.5 lg:flex">
        <div className="relative h-28 shrink-0 overflow-hidden rounded-md border border-border">
          <img
            src={STUDY_PHOTOS.heroNight}
            alt="Phòng đọc tài liệu"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2.5 text-xs font-semibold text-white">
            <Link href={`/courses/${doc.course_id}`} className="hover:underline">
              Quay lại môn học
            </Link>
          </div>
        </div>

        <div className="rounded-md border border-border bg-secondary/60 p-3 text-xs">
          <div className="font-semibold text-foreground">
            Trạng thái AI: {documentStatus[doc.status]}
          </div>
          {processing && (
            <div className="mt-1 text-ink-3">
              {processing.chunk_count} đoạn đã lập chỉ mục
            </div>
          )}
          {doc.status === "failed" && (
            <div className="mt-2 space-y-2">
              <p className="text-destructive">
                {processing?.error_message || "Xử lý tài liệu thất bại."}
              </p>
              {doc.owner_id === user.id && (
                <Button size="xs" variant="outline" onClick={retryProcessing}>
                  <RefreshCw className="size-3" />
                  Thử xử lý lại
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="text-xs font-medium text-ink-3">Tài liệu cùng môn</div>
        <div className="space-y-1.5">
          {siblings.map((item) => (
            <Link
              key={item.id}
              href={`/documents/${item.id}`}
              className={cn(
                "flex items-center gap-2.5 rounded-md border p-2 text-xs transition-colors",
                item.id === doc.id
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-transparent hover:bg-secondary",
              )}
            >
              <img
                src={pickCourseCover(item.id)}
                alt=""
                className="size-9 shrink-0 rounded object-cover"
              />
              <div className="min-w-0">
                <div className="truncate font-semibold">{item.title}</div>
                <div className="text-[11px] text-ink-3">
                  {documentStatus[item.status]}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </aside>

      {/* Column 2: PDF Reader on Dot Grid */}
      <section className="relative flex min-h-[65vh] min-w-0 flex-1 flex-col overflow-hidden lg:min-h-0">
        {pdfBlobUrl ? (
          <PdfReader
            url={pdfBlobUrl}
            title={doc.title}
            page={page}
            onPageChange={setPage}
            onSelection={setSelection}
          />
        ) : (
          <LoadingState label="Đang tải tệp PDF..." />
        )}

        {selection && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-foreground px-4 py-2.5 text-xs text-background">
            <span className="truncate">
              Đã chọn {selection.text.length} ký tự (Trang {selection.page_number})
            </span>
            <div className="flex items-center gap-2">
              <Button size="xs" onClick={() => openSelectionDialog("flashcard")}>
                Tạo Flashcard
              </Button>
              <Button
                size="xs"
                variant="outline"
                className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                onClick={() => openSelectionDialog("mindmap")}
              >
                Thêm nhánh sơ đồ
              </Button>
              <button
                type="button"
                onClick={() => setSelection(null)}
                className="px-1.5 text-xs opacity-75 hover:opacity-100"
              >
                Đóng
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Resizable Vertical Splitter Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Kéo để thay đổi độ rộng khung AI bên phải"
        title="Kéo trái/phải để đổi độ rộng (nháy đúp để đặt lại)"
        onPointerDown={(e) => {
          e.preventDefault();
          setDraggingSplit(true);
        }}
        onDoubleClick={() => {
          setStudioWidth(420);
          window.localStorage.setItem("studyflow-studio-width", "420");
        }}
        className={cn(
          "group relative hidden w-2 shrink-0 cursor-col-resize items-center justify-center border-x border-border bg-secondary/70 transition-colors hover:bg-primary/20 lg:flex",
          draggingSplit && "bg-primary/30",
        )}
      >
        <GripVertical className="size-3.5 text-ink-3 transition-colors group-hover:text-primary" />
      </div>

      {/* Column 3: AI Studio (RAG Q&A, Flashcards, Mindmap, Quiz) */}
      <aside className="flex min-h-[520px] shrink-0 flex-col overflow-hidden border-t border-border bg-card lg:min-h-0 lg:w-[var(--studio-w)] lg:border-t-0">
        <div className="flex shrink-0 border-b border-border px-2">
          {(
            [
              ["qa", "Hỏi đáp"],
              ["cards", "Flashcard"],
              ["mindmap", "Sơ đồ"],
              ["quiz", "Quiz"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAiTab(id)}
              className={cn(
                "border-b-2 px-3 py-3 text-xs font-medium transition-colors",
                aiTab === id
                  ? "border-primary font-semibold text-primary"
                  : "border-transparent text-ink-3 hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Tab: RAG Q&A */}
        {aiTab === "qa" && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="flex items-center gap-2 border-b border-border px-3 py-2">
              <AppSelect
                ariaLabel="Chọn cuộc hội thoại"
                size="sm"
                className="min-w-0 flex-1"
                value={activeConvId}
                onValueChange={setActiveConvId}
                options={
                  conversations.length === 0
                    ? [{ value: "", label: "Hội thoại mới" }]
                    : conversations.map((c) => ({ value: c.id, label: c.title }))
                }
              />
              <Button size="icon-xs" variant="outline" onClick={newConversation} title="Hội thoại mới">
                <Plus className="size-3.5" />
              </Button>
              {activeConvId && (
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="text-ink-3 hover:text-destructive"
                  onClick={() => deleteConversation(activeConvId)}
                  title="Xóa hội thoại"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {turns.length === 0 ? (
                <p className="py-8 text-center text-xs text-ink-3">
                  Đặt câu hỏi về tài liệu này. Câu trả lời sẽ đi kèm trích dẫn trang nguồn.
                </p>
              ) : (
                turns.map((t) => (
                  <div key={t.id} className="space-y-2.5">
                    <div className="ml-8 rounded-lg rounded-br-xs bg-primary px-3.5 py-2.5 text-xs text-primary-foreground">
                      {t.question}
                    </div>
                    <div className="rounded-lg rounded-bl-xs border border-border bg-secondary/60 p-3.5 text-xs leading-relaxed">
                      <p className="whitespace-pre-wrap">{t.answer}</p>
                      {t.citations.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border pt-2">
                          {t.citations.map((c, idx) => (
                            <button
                              key={`${c.chunk_id}-${idx}`}
                              type="button"
                              onClick={() => {
                                setPage(c.page_number);
                                toast.success(`Đã mở Trang ${c.page_number}`);
                              }}
                              className="rounded bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground hover:opacity-80"
                            >
                              Trang {c.page_number}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={askQuestion} className="flex gap-2 border-t border-border p-3">
              <Input
                placeholder={
                  doc.status === "ready"
                    ? "Hỏi về tài liệu này..."
                    : "Tài liệu cần xử lý xong để hỏi đáp..."
                }
                disabled={doc.status !== "ready" || asking}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <Button
                type="submit"
                size="icon"
                disabled={doc.status !== "ready" || asking || !question.trim()}
                aria-label="Gửi câu hỏi"
              >
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        )}

        {/* Tab: Flashcards (Multi-deck switcher + 3D flip + manual/share/AI) */}
        {aiTab === "cards" && (
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {/* Deck Switcher Bar */}
            <div className="space-y-2 border-b border-border pb-3">
              <div className="flex items-center gap-1.5">
                <AppSelect
                  ariaLabel="Chọn bộ Flashcard"
                  size="sm"
                  className="min-w-0 flex-1"
                  value={activeFlashcardId}
                  onValueChange={(id) => setActiveFlashcardId(id)}
                  options={
                    materials.filter((m) => m.kind === "flashcards").length > 0
                      ? materials
                          .filter((m) => m.kind === "flashcards")
                          .map((m) => ({ value: m.id, label: m.title }))
                      : [{ value: "", label: "Chưa có bộ Flashcard nào" }]
                  }
                />
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => openNewDeckDialog("flashcards")}
                  title="Tạo bộ Flashcard mới"
                >
                  <Plus className="size-3.5" />
                  Bộ mới
                </Button>
                {activeFlashcardMat && (
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    className="text-ink-3 hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => void deleteActiveMaterial("flashcards")}
                    title="Xóa bộ Flashcard đang mở"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
              {materials.filter((m) => m.kind === "flashcards").length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-ink-3">
                    {materials.filter((m) => m.kind === "flashcards").length} bộ:
                  </span>
                  {materials
                    .filter((m) => m.kind === "flashcards")
                    .map((m, i) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setActiveFlashcardId(m.id)}
                        className={cn(
                          "max-w-[160px] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                          m.id === activeFlashcardId
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-secondary/60 text-ink-2 hover:border-primary/50 hover:text-foreground",
                        )}
                        title={m.title}
                      >
                        #{i + 1} {m.title}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs text-ink-2">
                <input
                  type="checkbox"
                  checked={onlyUnknown}
                  onChange={(e) => {
                    setOnlyUnknown(e.target.checked);
                    setCardIdx(0);
                    setCardFlipped(false);
                  }}
                />
                Chỉ thẻ chưa nhớ
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button size="xs" onClick={openCreateCardDialog}>
                  <Plus className="size-3.5" />
                  Thêm thẻ
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setImportCode("");
                    setImportKind("flashcards");
                  }}
                  title="Nhập Flashcard từ mã chia sẻ"
                >
                  <Download className="size-3.5" />
                  Nhập mã
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={!activeFlashcardMat || allCards.length === 0}
                  onClick={() => void openShareDialog("flashcards")}
                  title="Chia sẻ bộ Flashcard"
                >
                  <Share2 className="size-3.5" />
                  Chia sẻ
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={doc.status !== "ready" || generatingMat}
                  onClick={() => generateMaterial("flashcards")}
                >
                  <Sparkles className="size-3.5" />
                  {generatingMat ? "Đang tạo..." : "AI mở rộng"}
                </Button>
              </div>
            </div>

            {!currentCardEntry ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-ink-3">
                <p>Chưa có Flashcard nào.</p>
                <p className="mt-1">
                  Bấm <strong>+ Thêm thẻ</strong> để tự tạo, bôi đen văn bản trên PDF, hoặc dùng <strong>AI mở rộng</strong>.
                </p>
              </div>
            ) : (
              <>
                {/* Mastery Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-ink-3">
                    <span>
                      Tiến độ ghi nhớ:{" "}
                      <strong className="text-foreground">
                        {allCards.filter((c) => c.known).length}/{allCards.length}
                      </strong>{" "}
                      thẻ
                    </span>
                    <span className="tabular-nums">
                      {Math.round(
                        (allCards.filter((c) => c.known).length /
                          Math.max(1, allCards.length)) *
                          100,
                      )}
                      %
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{
                        width: `${Math.round((allCards.filter((c) => c.known).length / Math.max(1, allCards.length)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* 3D Flip Flashcard */}
                <div
                  className="cursor-pointer select-none"
                  style={{ perspective: "1200px" }}
                  onClick={() => setCardFlipped((v) => !v)}
                >
                  <div
                    className="relative min-h-[250px] w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      transformStyle: "preserve-3d",
                      transform: cardFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
                    }}
                  >
                    {/* FRONT FACE (Question) */}
                    <div
                      className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border-[1.5px] border-border bg-card p-5 shadow-sm"
                      style={{ backfaceVisibility: "hidden" }}
                    >
                      <div className="absolute inset-x-0 top-0 h-1 bg-primary" />
                      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11.5px] text-ink-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                          <span className="size-1.5 rounded-full bg-primary" />
                          Câu hỏi · Thẻ {(cardIdx % visibleCards.length) + 1}/{visibleCards.length}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                              currentCardEntry.card.known
                                ? "bg-accent text-status-ok"
                                : "bg-secondary text-status-warn",
                            )}
                          >
                            {currentCardEntry.card.known ? "Đã nhớ" : "Chưa nhớ"}
                          </span>
                          <button
                            type="button"
                            title="Sửa thẻ"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditCardDialog(currentCardEntry.idx);
                            }}
                            className="rounded-md p-1 text-ink-3 hover:bg-secondary hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Xóa thẻ"
                            onClick={(e) => {
                              e.stopPropagation();
                              void deleteCardAt(currentCardEntry.idx);
                            }}
                            className="rounded-md p-1 text-ink-3 hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="my-4 flex flex-1 items-center justify-center overflow-y-auto px-2 text-center">
                        <p className="font-editorial text-lg font-semibold leading-snug text-foreground whitespace-pre-wrap">
                          {currentCardEntry.card.front}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-[11px] text-ink-3">
                        <span>Chạm vào thẻ để lật xem đáp án</span>
                        {currentCardEntry.card.excerpt && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPage(currentCardEntry.card.excerpt!.page_number);
                            }}
                            className="rounded bg-accent px-2 py-0.5 font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                          >
                            Trang {currentCardEntry.card.excerpt.page_number}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* BACK FACE (Answer) */}
                    <div
                      className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border-[1.5px] border-primary/50 bg-accent/45 p-5 shadow-sm"
                      style={{
                        backfaceVisibility: "hidden",
                        transform: "rotateY(180deg)",
                      }}
                    >
                      <div className="absolute inset-x-0 top-0 h-1 bg-[#E5A93C]" />
                      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11.5px] text-ink-3">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                          <span className="size-1.5 rounded-full bg-[#E5A93C]" />
                          Đáp án · Thẻ {(cardIdx % visibleCards.length) + 1}/{visibleCards.length}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                            currentCardEntry.card.known
                              ? "bg-card text-status-ok"
                              : "bg-card text-status-warn",
                          )}
                        >
                          {currentCardEntry.card.known ? "Đã nhớ" : "Chưa nhớ"}
                        </span>
                      </div>

                      <div className="my-4 flex flex-1 items-center justify-center overflow-y-auto px-2 text-center">
                        <p className="text-sm font-medium leading-relaxed text-foreground whitespace-pre-wrap">
                          {currentCardEntry.card.back}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-primary/20 pt-2.5 text-[11px] text-ink-2">
                        <span>Chạm để lật lại mặt câu hỏi</span>
                        {currentCardEntry.card.excerpt && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPage(currentCardEntry.card.excerpt!.page_number);
                            }}
                            className="rounded bg-card px-2 py-0.5 font-semibold text-primary shadow-2xs hover:bg-primary hover:text-primary-foreground"
                          >
                            Nguồn: Trang {currentCardEntry.card.excerpt.page_number}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1.5">
                    <Button
                      size="icon-xs"
                      variant="outline"
                      onClick={() => {
                        setCardIdx((i) => (i - 1 + visibleCards.length) % visibleCards.length);
                        setCardFlipped(false);
                      }}
                    >
                      <ChevronLeft className="size-3.5" />
                    </Button>
                    <Button
                      size="icon-xs"
                      variant="outline"
                      onClick={() => {
                        setCardIdx((i) => (i + 1) % visibleCards.length);
                        setCardFlipped(false);
                      }}
                    >
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => markCardKnown(currentCardEntry.idx, false)}
                    >
                      Cần ôn
                    </Button>
                    <Button
                      size="xs"
                      onClick={() => markCardKnown(currentCardEntry.idx, true)}
                    >
                      Đã nhớ
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab: Mindmap (Multi-map switcher + NotebookLM Interactive Mode) */}
        {aiTab === "mindmap" && (
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {/* Mindmap Switcher Bar */}
            <div className="space-y-2 border-b border-border pb-3">
              <div className="flex items-center gap-1.5">
                <AppSelect
                  ariaLabel="Chọn Sơ đồ tư duy"
                  size="sm"
                  className="min-w-0 flex-1"
                  value={activeMindmapId}
                  onValueChange={(id) => setActiveMindmapId(id)}
                  options={
                    materials.filter((m) => m.kind === "mindmap").length > 0
                      ? materials
                          .filter((m) => m.kind === "mindmap")
                          .map((m) => ({ value: m.id, label: m.title }))
                      : [{ value: "", label: "Chưa có Sơ đồ tư duy nào" }]
                  }
                />
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => openNewDeckDialog("mindmap")}
                  title="Tạo Sơ đồ tư duy mới"
                >
                  <Plus className="size-3.5" />
                  Sơ đồ mới
                </Button>
                {activeMindmapMat && (
                  <Button
                    size="icon-xs"
                    variant="ghost"
                    className="text-ink-3 hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => void deleteActiveMaterial("mindmap")}
                    title="Xóa Sơ đồ đang mở"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
              {materials.filter((m) => m.kind === "mindmap").length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-ink-3">
                    {materials.filter((m) => m.kind === "mindmap").length} sơ đồ:
                  </span>
                  {materials
                    .filter((m) => m.kind === "mindmap")
                    .map((m, i) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setActiveMindmapId(m.id)}
                        className={cn(
                          "max-w-[160px] truncate rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                          m.id === activeMindmapId
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-secondary/60 text-ink-2 hover:border-primary/50 hover:text-foreground",
                        )}
                        title={m.title}
                      >
                        #{i + 1} {m.title}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-xs">Sơ đồ tư duy tương tác</strong>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="xs"
                  onClick={() =>
                    openAddNodeDialog(
                      activeMindmapMat?.content.nodes.find((n) => n.parent_id === null)?.id ??
                        null,
                    )
                  }
                >
                  <Plus className="size-3.5" />
                  Thêm nhánh
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setImportCode("");
                    setImportKind("mindmap");
                  }}
                  title="Nhập Sơ đồ từ mã chia sẻ"
                >
                  <Download className="size-3.5" />
                  Nhập mã
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={!activeMindmapMat || activeMindmapMat.content.nodes.length === 0}
                  onClick={() => void openShareDialog("mindmap")}
                  title="Chia sẻ Sơ đồ tư duy"
                >
                  <Share2 className="size-3.5" />
                  Chia sẻ
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={doc.status !== "ready" || generatingMat}
                  onClick={() => generateMaterial("mindmap")}
                >
                  <Sparkles className="size-3.5" />
                  {generatingMat ? "Đang tạo..." : "AI mở rộng"}
                </Button>
              </div>
            </div>

            {!activeMindmapMat || activeMindmapMat.content.nodes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-ink-3">
                <p>Chưa có sơ đồ tư duy nào.</p>
                <p className="mt-1">
                  Bấm <strong>+ Thêm nhánh</strong> để tự vẽ sơ đồ, bôi đen văn bản trên PDF, hoặc bấm <strong>AI mở rộng</strong>.
                </p>
              </div>
            ) : (
              <MindmapCanvas
                nodes={activeMindmapMat.content.nodes}
                busy={savingManual}
                onJumpPage={(p) => {
                  setPage(p);
                  toast.success(`Đã mở Trang ${p}`);
                }}
                onAddChild={(parentId) => openAddNodeDialog(parentId)}
                onEditNode={(node) => openEditNodeDialog(node)}
                onQuickRename={(nodeId, label) => void quickRenameMindmapNode(nodeId, label)}
                onDeleteNode={(nodeId) => void deleteMindmapNode(nodeId)}
                onAskNode={(node) => askAboutMindmapNode(node)}
              />
            )}
          </div>
        )}

        {/* Tab: Quiz (Manual first + AI expansion) */}
        {aiTab === "quiz" && (
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-xs">Bộ Quiz của tài liệu</strong>
              <div className="flex items-center gap-1.5">
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => {
                    setImportCode("");
                    setImportKind("quiz");
                  }}
                >
                  <Download className="size-3.5" />
                  Nhập mã
                </Button>
                <Button size="xs" onClick={openManualQuizDialog}>
                  <Plus className="size-3.5" />
                  Tạo Quiz thủ công
                </Button>
              </div>
            </div>

            <form
              onSubmit={generateQuiz}
              className="space-y-3 rounded-xl border border-border bg-secondary/40 p-3.5 text-xs"
            >
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <Sparkles className="size-3.5 text-primary" />
                Mở rộng bằng AI: Sinh nhanh từ tài liệu
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-ink-3">Số câu (1–10)</span>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={quizCount}
                    onChange={(e) => setQuizCount(Number(e.target.value))}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-3">Độ khó</span>
                  <AppSelect
                    ariaLabel="Chọn độ khó quiz"
                    size="sm"
                    className="w-full"
                    value={quizDiff}
                    onValueChange={(val) =>
                      setQuizDiff(val as "easy" | "medium" | "hard")
                    }
                    options={[
                      { value: "easy", label: "Dễ" },
                      { value: "medium", label: "Trung bình" },
                      { value: "hard", label: "Khó" },
                    ]}
                  />
                </label>
              </div>
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className="w-full"
                disabled={doc.status !== "ready" || generatingQuiz}
              >
                <Sparkles className="size-3.5" />
                {generatingQuiz ? "Đang tạo quiz..." : "Sinh quiz bằng AI"}
              </Button>
            </form>

            <div className="space-y-2">
              {quizzes.length === 0 ? (
                <p className="py-4 text-center text-xs text-ink-3">
                  Chưa có bộ Quiz nào. Bạn có thể tự soạn thủ công hoặc dùng AI sinh nhanh.
                </p>
              ) : (
                quizzes.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs transition-colors hover:border-primary"
                  >
                    <Link href={`/quizzes/${q.id}`} className="min-w-0 flex-1">
                      <div className="truncate font-semibold hover:text-primary">
                        {q.title}
                      </div>
                      <div className="mt-1 text-ink-3">
                        {q.question_count ?? "—"} câu · {difficultyLabels[q.difficulty]} ·{" "}
                        {q.status === "published" ? "Đã phát hành" : "Bản nháp"}
                      </div>
                    </Link>
                    <Button
                      size="icon-xs"
                      variant="outline"
                      title="Chia sẻ bộ Quiz"
                      aria-label="Chia sẻ bộ Quiz"
                      onClick={() => void openShareDialog("quiz", q)}
                    >
                      <Share2 className="size-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </aside>
      <Dialog
        open={Boolean(selectionDialogKind)}
        onOpenChange={(open) => {
          if (!open) setSelectionDialogKind(null);
        }}
      >
        <DialogContent className="bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-editorial text-2xl">
              {selectionDialogKind === "flashcard"
                ? "Tạo Flashcard từ đoạn trích"
                : "Thêm nhánh vào Sơ đồ tư duy"}
            </DialogTitle>
            <DialogDescription>
              Đoạn văn bản chọn tại Trang {selection?.page_number} sẽ được lưu làm{" "}
              {selectionDialogKind === "flashcard" ? "mặt sau (đáp án)" : "ghi chú nguồn"}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitSelectionDialog} className="mt-2 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="selection-input">
                {selectionDialogKind === "flashcard"
                  ? "Câu hỏi mặt trước"
                  : "Tên nhánh mới"}
              </Label>
              <Input
                id="selection-input"
                required
                value={selectionPromptText}
                onChange={(e) => setSelectionPromptText(e.target.value)}
              />
            </div>
            {selection && (
              <div className="max-h-32 overflow-y-auto rounded-lg border border-border bg-secondary/50 p-3 font-editorial text-sm text-ink-2">
                “{selection.text}”
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectionDialogKind(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingSelection}>
                {savingSelection ? "Đang lưu..." : "Lưu học liệu"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Flashcard Create/Edit Dialog */}
      <Dialog open={cardDialogOpen} onOpenChange={setCardDialogOpen}>
        <DialogContent className="bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-editorial text-2xl">
              {editingCardIdx !== null ? "Chỉnh sửa Flashcard" : "Tạo Flashcard thủ công"}
            </DialogTitle>
            <DialogDescription>
              Tự nhập câu hỏi mặt trước, đáp án mặt sau và số trang giáo trình nguồn (tùy chọn).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveManualCard} className="mt-2 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="manual-card-front">Mặt trước (Câu hỏi / Khái niệm)</Label>
              <Textarea
                id="manual-card-front"
                required
                rows={2}
                placeholder="Ví dụ: Deadlock xảy ra khi nào?"
                value={cardFront}
                onChange={(e) => setCardFront(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-card-back">Mặt sau (Đáp án / Giải thích)</Label>
              <Textarea
                id="manual-card-back"
                required
                rows={3}
                placeholder="Nhập định nghĩa hoặc đáp án ngắn gọn..."
                value={cardBack}
                onChange={(e) => setCardBack(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-card-page">Trang PDF tham chiếu (tùy chọn)</Label>
              <Input
                id="manual-card-page"
                type="number"
                min={1}
                placeholder="Ví dụ: 1"
                value={cardPage}
                onChange={(e) => setCardPage(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCardDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingManual}>
                {savingManual ? "Đang lưu..." : "Lưu thẻ"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Mindmap Node Add/Edit Dialog */}
      <Dialog
        open={Boolean(nodeDialogMode)}
        onOpenChange={(open) => {
          if (!open) setNodeDialogMode(null);
        }}
      >
        <DialogContent className="bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-editorial text-2xl">
              {nodeDialogMode === "edit" ? "Chỉnh sửa nhánh sơ đồ" : "Thêm nhánh Sơ đồ tư duy"}
            </DialogTitle>
            <DialogDescription>
              Tự xây dựng cây kiến thức theo ý bạn, có thể gắn số trang PDF để nhảy nhanh khi ôn tập.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={saveManualNode} className="mt-2 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="manual-node-label">Tên nhánh</Label>
              <Input
                id="manual-node-label"
                required
                placeholder="Ví dụ: Điều kiện thực tập"
                value={nodeLabel}
                onChange={(e) => setNodeLabel(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-node-note">Ghi chú chi tiết (tùy chọn)</Label>
              <Textarea
                id="manual-node-note"
                rows={3}
                placeholder="Tóm tắt ý chính hoặc trích dẫn..."
                value={nodeNote}
                onChange={(e) => setNodeNote(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-node-page">Trang PDF nguồn (tùy chọn)</Label>
              <Input
                id="manual-node-page"
                type="number"
                min={1}
                placeholder="Ví dụ: 1"
                value={nodePage}
                onChange={(e) => setNodePage(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNodeDialogMode(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingManual}>
                {savingManual ? "Đang lưu..." : "Lưu nhánh"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Manual Quiz Create Dialog (Spacious 3xl Layout) */}
      <Dialog open={manualQuizOpen} onOpenChange={setManualQuizOpen}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto bg-card sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-editorial text-2xl">
              Tạo Quiz thủ công
            </DialogTitle>
            <DialogDescription>
              Tạo bộ câu hỏi tự soạn gắn với tài liệu này (sau khi lưu bạn có thể mở để biên soạn thêm câu, phát hành hoặc giao vào lớp).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitManualQuiz} className="mt-2 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-3">
                <Label htmlFor="manual-quiz-title">Tiêu đề bộ Quiz</Label>
                <Input
                  id="manual-quiz-title"
                  required
                  value={manualQuizTitle}
                  onChange={(e) => setManualQuizTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="manual-quiz-topic">Chủ đề</Label>
                <Input
                  id="manual-quiz-topic"
                  required
                  value={manualQuizTopic}
                  onChange={(e) => setManualQuizTopic(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Độ khó</Label>
                <AppSelect
                  ariaLabel="Độ khó quiz thủ công"
                  className="w-full"
                  value={manualQuizDiff}
                  onValueChange={(v) =>
                    setManualQuizDiff(v as "easy" | "medium" | "hard")
                  }
                  options={[
                    { value: "easy", label: "Dễ" },
                    { value: "medium", label: "Trung bình" },
                    { value: "hard", label: "Khó" },
                  ]}
                />
              </div>
            </div>

            <div className="space-y-1.5 border-t border-border pt-3">
              <Label htmlFor="manual-q-text">Câu hỏi 1</Label>
              <Textarea
                id="manual-q-text"
                required
                rows={2}
                placeholder="Nhập nội dung câu hỏi..."
                value={manualQText}
                onChange={(e) => setManualQText(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>4 lựa chọn (chọn nút tròn cho đáp án đúng)</Label>
              <div className="grid gap-3 sm:grid-cols-2">
                {manualChoices.map((choice, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border p-2 transition-colors",
                      manualCorrectIdx === idx
                        ? "border-primary bg-accent/40"
                        : "border-border bg-secondary/20",
                    )}
                  >
                    <input
                      type="radio"
                      name="manual-correct"
                      checked={manualCorrectIdx === idx}
                      onChange={() => setManualCorrectIdx(idx)}
                      aria-label={`Đáp án đúng là lựa chọn ${String.fromCharCode(65 + idx)}`}
                    />
                    <span className="w-5 text-xs font-bold text-ink-2">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <Input
                      required
                      className="h-9"
                      placeholder={`Lựa chọn ${String.fromCharCode(65 + idx)}`}
                      value={choice}
                      onChange={(e) => {
                        const next = [...manualChoices] as [string, string, string, string];
                        next[idx] = e.target.value;
                        setManualChoices(next);
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="manual-q-exp">Giải thích đáp án</Label>
              <Textarea
                id="manual-q-exp"
                rows={2}
                placeholder="Giải thích ngắn vì sao đáp án trên đúng..."
                value={manualExplanation}
                onChange={(e) => setManualExplanation(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setManualQuizOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingManualQuiz}>
                {savingManualQuiz ? "Đang tạo..." : "Lưu bộ Quiz"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Deck / Mindmap Dialog */}
      <Dialog
        open={Boolean(newDeckKind)}
        onOpenChange={(open) => {
          if (!open) setNewDeckKind(null);
        }}
      >
        <DialogContent className="bg-card sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-editorial text-2xl">
              {newDeckKind === "flashcards"
                ? "Tạo bộ Flashcard mới"
                : "Tạo Sơ đồ tư duy mới"}
            </DialogTitle>
            <DialogDescription>
              Bạn có thể tạo nhiều bộ riêng theo từng chương hoặc chủ đề ôn thi trên cùng tài liệu này.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitNewDeck} className="mt-2 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-deck-title">
                {newDeckKind === "flashcards" ? "Tên bộ Flashcard" : "Tên Sơ đồ tư duy"}
              </Label>
              <Input
                id="new-deck-title"
                required
                value={newDeckTitle}
                onChange={(e) => setNewDeckTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-deck-front">
                {newDeckKind === "flashcards"
                  ? "Câu hỏi thẻ đầu tiên (tùy chọn)"
                  : "Tên nút gốc trung tâm (tùy chọn)"}
              </Label>
              <Input
                id="new-deck-front"
                placeholder={
                  newDeckKind === "flashcards"
                    ? "Ví dụ: Khái niệm cốt lõi chương 1?"
                    : "Mặc định lấy theo tên sơ đồ"
                }
                value={newDeckFirstFront}
                onChange={(e) => setNewDeckFirstFront(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-deck-back">
                {newDeckKind === "flashcards"
                  ? "Đáp án thẻ đầu tiên (tùy chọn)"
                  : "Ghi chú cho nút gốc (tùy chọn)"}
              </Label>
              <Textarea
                id="new-deck-back"
                rows={2}
                placeholder={
                  newDeckKind === "flashcards"
                    ? "Nhập đáp án ngắn gọn..."
                    : "Mô tả ngắn mục tiêu của sơ đồ..."
                }
                value={newDeckFirstBack}
                onChange={(e) => setNewDeckFirstBack(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setNewDeckKind(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={creatingDeck}>
                {creatingDeck ? "Đang tạo..." : "Tạo mới"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Import from Share Code Dialog */}
      <Dialog
        open={Boolean(importKind)}
        onOpenChange={(open) => {
          if (!open) setImportKind(null);
        }}
      >
        <DialogContent className="bg-card sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-editorial text-2xl">
              Nhập{" "}
              {importKind === "flashcards"
                ? "Flashcard"
                : importKind === "mindmap"
                  ? "Sơ đồ tư duy"
                  : "Bộ Quiz"}{" "}
              từ mã chia sẻ
            </DialogTitle>
            <DialogDescription>
              Dán mã chia sẻ (ví dụ <span className="font-mono">SF-3EV56P</span>) để thêm trực tiếp vào tài liệu này và tiếp tục chỉnh sửa.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submitImportShare} className="mt-2 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="import-share-code">Mã chia sẻ</Label>
              <Input
                id="import-share-code"
                required
                autoFocus
                placeholder="VD: SF-3EV56P"
                value={importCode}
                onChange={(e) => setImportCode(e.target.value)}
                className="font-mono uppercase tracking-wider"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setImportKind(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={importingShare}>
                {importingShare ? "Đang nhập..." : "Nhập vào tài liệu"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Share Dialog for Flashcard, Mindmap & Quiz */}
      <Dialog
        open={Boolean(shareState)}
        onOpenChange={(open) => {
          if (!open) setShareState(null);
        }}
      >
        <DialogContent className="bg-card sm:max-w-xl">
          {shareState && (
            <>
              <DialogHeader>
                <DialogTitle className="font-editorial text-2xl">
                  Chia sẻ{" "}
                  {shareState.kind === "flashcards"
                    ? "Flashcard"
                    : shareState.kind === "mindmap"
                      ? "Sơ đồ tư duy"
                      : "Bộ Quiz"}
                </DialogTitle>
                <DialogDescription>{shareState.title}</DialogDescription>
              </DialogHeader>

              <div className="mt-2 space-y-4 text-sm">
                <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-secondary/35 p-4 sm:flex-row">
                  {shareState.qrDataUrl && (
                    <img
                      src={shareState.qrDataUrl}
                      alt="Mã QR chia sẻ"
                      className="size-28 shrink-0 rounded-lg border border-border bg-white p-1.5"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/40 bg-accent/50 px-3 py-2">
                      <div>
                        <div className="text-[11px] font-medium text-ink-2">
                          Mã chia sẻ (dán tại trang /shared để xem ngay)
                        </div>
                        <div className="font-mono text-lg font-bold tracking-wider text-primary">
                          {shareState.code}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          void navigator.clipboard.writeText(shareState.code);
                          toast.success(`Đã sao chép mã ${shareState.code}`);
                        }}
                      >
                        <Copy className="size-3.5" />
                        Chép mã
                      </Button>
                    </div>

                    <div className="flex gap-2">
                      <Input
                        readOnly
                        value={shareState.url}
                        className="h-9 font-mono text-xs"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          void navigator.clipboard.writeText(shareState.url);
                          toast.success("Đã sao chép liên kết chia sẻ.");
                        }}
                      >
                        <Copy className="size-3.5" />
                        Chép link
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Nội dung rút gọn (dễ dán vào Zalo / Messenger / Notion)</Label>
                  <Textarea
                    readOnly
                    rows={5}
                    value={shareState.markdown}
                    className="font-mono text-xs"
                  />
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(shareState.markdown);
                      toast.success("Đã sao chép nội dung Markdown.");
                    }}
                  >
                    <Copy className="size-3.5" />
                    Sao chép nội dung
                  </Button>
                  <Button onClick={downloadShareMarkdown}>
                    <Download className="size-3.5" />
                    Tải file .md
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function DocumentPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ReadingRoomContent />
    </Suspense>
  );
}

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  KeyRound,
  Pill,
  ReceiptIndianRupee,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/gst";

interface MedicineResult {
  id: string;
  sku: string;
  brandName: string;
  genericName: string;
  category: string;
  strength: string;
  batchNumber: string;
  manufacturer: string;
  supplierName: string;
  purchasePrice: number;
  mrp: number;
  gstApplicable: boolean;
  stockQty: number;
  reorderLevel: number;
  unit: string;
  expiryDate: string;
  daysLeft: number;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  expiryStatus: "OK" | "EXPIRING_60" | "EXPIRING_30" | "EXPIRED";
}

interface SummaryResult {
  totalMedicines: number;
  totalSuppliers: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiredCount: number;
  expiringSoonCount: number;
  inventoryValue: number;
  totalSupplierDue: number;
  pendingBillsCount: number;
  recentMovements: Array<{
    brandName: string;
    movementType: string;
    quantity: number;
    newStock: number;
    date: string;
  }>;
  pendingBills: Array<{
    invoiceNo: string;
    supplierName: string;
    balanceDue: number;
    status: string;
    dueDate: string;
  }>;
}

interface ToolResult {
  toolName: "getLowStockMedicines" | "getExpiringMedicines" | "searchMedicine" | "getStockSummary" | string;
  args?: Record<string, unknown>;
  data: Record<string, unknown>;
}

interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  toolResults?: ToolResult[];
  isError?: boolean;
  unconfigured?: boolean;
}

function GeminiSparkleIcon({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2C12.3 7.1 16.9 11.7 22 12C16.9 12.3 12.3 16.9 12 22C11.7 16.9 7.1 12.3 2 12C7.1 11.7 11.7 7.1 12 2Z"
        fill="currentColor"
      />
      <circle cx="19" cy="5" r="1.6" fill="#FFD8C8" />
    </svg>
  );
}

const QUICK_PROMPTS = [
  { label: "Show Low Stock", prompt: "Show low stock medicines", icon: AlertTriangle },
  { label: "Expiry Alerts", prompt: "Which medicines are expiring soon?", icon: Pill },
  { label: "Stock Summary", prompt: "Give me a stock summary and pending bills", icon: BarChart3 },
  { label: "Check Paracetamol", prompt: "Check Paracetamol stock", icon: Pill },
] as const;

function StatusPill({ status, daysLeft }: { status: string; daysLeft?: number }) {
  if (status === "OUT_OF_STOCK") {
    return (
      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[9.5px] font-black text-white whitespace-nowrap">
        OUT OF STOCK
      </span>
    );
  }
  if (status === "LOW_STOCK") {
    return (
      <span className="rounded-full bg-amber-700 px-2 py-0.5 text-[9.5px] font-black text-white whitespace-nowrap">
        LOW STOCK
      </span>
    );
  }
  if (status === "EXPIRED") {
    return (
      <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[9.5px] font-black text-white whitespace-nowrap">
        EXPIRED{typeof daysLeft === "number" ? ` (${Math.abs(daysLeft)}d)` : ""}
      </span>
    );
  }
  if (status === "EXPIRING_30") {
    return (
      <span className="rounded-full bg-orange-700 px-2 py-0.5 text-[9.5px] font-black text-white whitespace-nowrap">
        {typeof daysLeft === "number" ? `${daysLeft}d left` : "≤30d"}
      </span>
    );
  }
  if (status === "EXPIRING_60") {
    return (
      <span className="rounded-full border border-[#fdba74] bg-[#fff7ed] px-2 py-0.5 text-[9.5px] font-bold text-[#c2410c] whitespace-nowrap">
        {typeof daysLeft === "number" ? `${daysLeft}d left` : "≤60d"}
      </span>
    );
  }
  return (
    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-bold text-emerald-800 whitespace-nowrap">
      IN STOCK
    </span>
  );
}

function ToolCards({ tool }: { tool: ToolResult }) {
  if (tool.toolName === "getLowStockMedicines") {
    const meds = ((tool.data?.medicines as MedicineResult[]) || []);
    return (
      <div className="mt-2 overflow-hidden rounded-xl border border-[#E8DFCF] bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center justify-between bg-[#141926] px-3 py-1.5 text-[10.5px] font-bold text-[#FBF7F0]">
          <span>Low / Out-of-Stock Medicines</span>
          <span className="rounded-full bg-[#F04E23] px-2 py-0.2 text-[9.5px] font-black">
            {meds.length}
          </span>
        </div>
        {meds.length === 0 ? (
          <div className="p-3 text-center text-[11px] font-semibold text-emerald-800">
            All medicines are above reorder levels!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px]">
              <thead className="border-b border-[#E8DFCF] bg-[#FBF7F0] text-[#1e293b] dark:bg-slate-700 dark:text-slate-200">
                <tr>
                  <th className="px-2.5 py-1.5 text-left font-bold">Medicine</th>
                  <th className="px-2 py-1.5 text-center font-bold">Qty</th>
                  <th className="px-2.5 py-1.5 text-right font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFCF]/60 dark:divide-slate-700">
                {meds.map((m) => (
                  <tr key={m.id}>
                    <td className="px-2.5 py-2">
                      <div className="font-bold text-[#141926] dark:text-white">{m.brandName}</div>
                      <div className="text-[9.5px] text-slate-600">Min {m.reorderLevel} · {m.supplierName}</div>
                    </td>
                    <td className="px-2 py-2 text-center font-black text-[#141926] dark:text-white">
                      {m.stockQty}
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <StatusPill status={m.stockStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (tool.toolName === "getExpiringMedicines") {
    const meds = ((tool.data?.medicines as MedicineResult[]) || []);
    return (
      <div className="mt-2 overflow-hidden rounded-xl border border-[#fdba74] bg-white dark:border-orange-900 dark:bg-slate-800">
        <div className="flex items-center justify-between bg-[#ea580c] px-3 py-1.5 text-[10.5px] font-bold text-white">
          <span>Expiry Alerts (Expired / ≤60d)</span>
          <span className="rounded-full bg-[#141926] px-2 py-0.2 text-[9.5px] font-black">
            {meds.length}
          </span>
        </div>
        {meds.length === 0 ? (
          <div className="p-3 text-center text-[11px] font-semibold text-emerald-800">
            No expired or expiring batches found.
          </div>
        ) : (
          <div className="divide-y divide-[#E8DFCF]/70 dark:divide-slate-700">
            {meds.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]">
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#141926] dark:text-white">
                    {m.brandName} <span className="font-normal text-slate-600">{m.strength}</span>
                  </div>
                  <div className="text-[9.5px] text-slate-600">
                    Batch {m.batchNumber} · {m.stockQty} {m.unit} · Exp {m.expiryDate}
                  </div>
                </div>
                <StatusPill status={m.expiryStatus} daysLeft={m.daysLeft} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tool.toolName === "searchMedicine") {
    const meds = ((tool.data?.medicines as MedicineResult[]) || []);
    const q = String(tool.data?.query || "");
    return (
      <div className="mt-2 space-y-1.5">
        {meds.length === 0 ? (
          <div className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] p-3 text-center text-[11px] text-slate-600">
            No medicines matched &ldquo;{q}&rdquo;.
          </div>
        ) : (
          meds.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-[#E8DFCF] bg-white p-3 text-[11px] shadow-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-extrabold text-[#141926] dark:text-white">
                    {m.brandName} {m.strength}
                  </div>
                  <div className="text-[10px] text-slate-600">
                    {m.genericName} · {m.manufacturer}
                  </div>
                </div>
                <StatusPill status={m.stockStatus} />
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg bg-[#FBF7F0] p-2 text-center text-[10px] dark:bg-slate-700/60">
                <div>
                  <span className="block text-slate-600">Stock</span>
                  <strong className="text-[#141926] dark:text-white">
                    {m.stockQty} {m.unit}
                  </strong>
                </div>
                <div>
                  <span className="block text-slate-600">MRP (5% GST)</span>
                  <strong className="text-[#141926] dark:text-white">{formatINR(m.mrp)}</strong>
                </div>
                <div>
                  <span className="block text-slate-600">Expiry</span>
                  <strong
                    className={
                      m.expiryStatus === "EXPIRED"
                        ? "text-rose-600"
                        : m.expiryStatus !== "OK"
                        ? "text-orange-600"
                        : "text-[#141926] dark:text-white"
                    }
                  >
                    {m.expiryDate}
                  </strong>
                </div>
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-slate-600">
                <span>Batch: <strong className="font-mono">{m.batchNumber}</strong></span>
                <span>{m.supplierName}</span>
              </div>
            </div>
          ))
        )}
      </div>
    );
  }

  if (tool.toolName === "getStockSummary") {
    const s = tool.data as unknown as SummaryResult;
    return (
      <div className="mt-2 space-y-2">
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="rounded-xl border border-[#E8DFCF] bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800">
            <div className="text-[9.5px] font-semibold text-slate-600">Total Medicines</div>
            <div className="text-lg font-black text-[#141926] dark:text-white">{s.totalMedicines}</div>
            <div className="text-[9.5px] text-slate-600">{formatINR(s.inventoryValue || 0)} value</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
            <div className="text-[9.5px] font-semibold text-amber-800">Low / Out Stock</div>
            <div className="text-lg font-black text-amber-900">
              {(s.lowStockCount || 0) + (s.outOfStockCount || 0)}
            </div>
            <div className="text-[9.5px] text-amber-700">
              {s.outOfStockCount} out · {s.lowStockCount} low
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5">
            <div className="text-[9.5px] font-semibold text-rose-800">Expiry Alerts</div>
            <div className="text-lg font-black text-rose-700">
              {(s.expiredCount || 0) + (s.expiringSoonCount || 0)}
            </div>
            <div className="text-[9.5px] text-rose-700">
              {s.expiredCount} expired · {s.expiringSoonCount} soon
            </div>
          </div>
          <div className="rounded-xl border border-[#F5D5C8] bg-[#FFF4E6] p-2.5">
            <div className="text-[9.5px] font-semibold text-[#9E2A0E]">Supplier Dues</div>
            <div className="text-base font-black text-[#F04E23]">
              {formatINR(s.totalSupplierDue || 0)}
            </div>
            <div className="text-[9.5px] text-[#9E2A0E]">{s.pendingBillsCount} pending bills</div>
          </div>
        </div>

        {s.recentMovements?.length > 0 && (
          <div className="rounded-xl border border-[#E8DFCF] bg-white p-2.5 text-[10px] dark:border-slate-700 dark:bg-slate-800">
            <div className="mb-1.5 font-extrabold text-[#141926] dark:text-white">
              Recent Stock Movements
            </div>
            <div className="space-y-1">
              {s.recentMovements.slice(0, 4).map((mv, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 truncate font-semibold text-slate-700 dark:text-slate-200">
                    {mv.movementType === "STOCK_IN" ? (
                      <ArrowDownLeft className="h-3 w-3 shrink-0 text-emerald-600" />
                    ) : (
                      <ArrowUpRight className="h-3 w-3 shrink-0 text-[#F04E23]" />
                    )}
                    <span className="truncate">{mv.brandName}</span>
                  </span>
                  <span
                    className={`font-black whitespace-nowrap ${
                      mv.movementType === "STOCK_IN" ? "text-emerald-800" : "text-[#F04E23]"
                    }`}
                  >
                    {mv.movementType === "STOCK_IN" ? `+${mv.quantity}` : `-${mv.quantity}`} → {mv.newStock}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {s.pendingBills?.length > 0 && (
          <div className="rounded-xl border border-[#E8DFCF] bg-white p-2.5 text-[10px] dark:border-slate-700 dark:bg-slate-800">
            <div className="mb-1.5 flex items-center gap-1 font-extrabold text-[#141926] dark:text-white">
              <ReceiptIndianRupee className="h-3 w-3 text-[#F04E23]" />
              Pending Supplier Bills
            </div>
            <div className="space-y-1">
              {s.pendingBills.slice(0, 3).map((b) => (
                <div key={b.invoiceNo} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-700 dark:text-slate-200">
                    <strong className="font-mono">{b.invoiceNo}</strong> · {b.supplierName}
                  </span>
                  <strong className="whitespace-nowrap text-[#F04E23]">
                    {formatINR(b.balanceDue)}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}

export function GeminiAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || configured !== null) return;
    fetch("/api/ai/assistant/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setConfigured(Boolean(d.configured));
      })
      .catch(() => {});
  }, [open, configured]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, open]);

  async function sendMessage(textRaw?: string) {
    const text = (textRaw ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
    };
    const nextHistory = [...messages, userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg]);
    if (!textRaw) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          message: text,
          history: nextHistory.slice(0, -1),
        }),
      });

      const rawText = await res.text();
      let data: {
        configured?: boolean;
        reply?: string;
        error?: string;
        toolResults?: ToolResult[];
      } | null = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (typeof data?.configured === "boolean") {
        setConfigured(data.configured);
      }

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "model",
            text:
              data?.error ||
              `Could not reach Gemini AI Assistant (HTTP ${res.status}). Ensure Laravel is running on port 8000.`,
            toolResults: data?.toolResults,
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: "model",
          text: data?.reply || "Here are the live results from your pharmacy inventory:",
          toolResults: data?.toolResults || [],
          unconfigured: data?.configured === false,
        },
      ]);
    } catch (err) {
      console.error("[Gemini Assistant] Fetch error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "model",
          text: "Network error contacting the AI assistant API. Please check your connection and backend server.",
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {/* Chat Popup / Drawer */}
      {open && (
        <div
          role="dialog"
          aria-label="AuraCare Gemini AI Assistant"
          className="flex h-[560px] max-h-[calc(100vh-6.5rem)] w-[calc(100vw-2rem)] sm:w-[410px] flex-col overflow-hidden rounded-3xl border border-[#E8DFCF] bg-[#FBF7F0] shadow-2xl shadow-[#141926]/25 transition dark:border-slate-700 dark:bg-slate-900"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-[#141926] px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F04E23] to-[#FF7A45] shadow-md shadow-[#F04E23]/40">
                <GeminiSparkleIcon className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold leading-tight">
                  AuraCare <span className="text-[#FF7A45]">Gemini AI</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] text-[#FFD8C8]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      configured === true
                        ? "bg-emerald-400 animate-pulse-soft"
                        : configured === false
                        ? "bg-amber-400"
                        : "bg-slate-400"
                    }`}
                  />
                  <span>
                    {configured === true
                      ? "Live MySQL + Gemini Connected"
                      : configured === false
                      ? "Add GEMINI_API_KEY in backend/.env"
                      : "Pharmacy Inventory Assistant"}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Clear chat"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/90 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close assistant"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#E8DFCF] bg-white p-4 text-xs text-[#1e293b] shadow-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <div className="font-extrabold text-[#141926] dark:text-white">
                    Ask me about your live pharmacy inventory
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">
                    I query your real MySQL <code>medicine</code> database via Gemini Function
                    Calling for low stock, expiry alerts, medicine lookup, movements, and pending
                    supplier bills.
                  </p>
                </div>

                {configured === false && (
                  <div className="flex items-start gap-2 rounded-2xl border border-[#fdba74] bg-[#fff7ed] p-3 text-[11px] text-[#9a3412]">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#ea580c]" />
                    <div>
                      <strong>API Key Needed for Full Gemini AI:</strong> Paste{" "}
                      <code className="rounded bg-white px-1 font-bold">GEMINI_API_KEY=...</code>{" "}
                      into <code>medical/backend/.env</code> and restart Laravel. Quick actions
                      below still preview live MySQL data!
                    </div>
                  </div>
                )}

                <div>
                  <div className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
                    Quick Actions
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_PROMPTS.map((q) => {
                      const Icon = q.icon;
                      return (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() => sendMessage(q.prompt)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[#E8DFCF] bg-white px-3 py-1.5 text-xs font-bold text-[#141926] shadow-xs transition hover:border-[#F04E23] hover:bg-[#FFEAE3] hover:text-[#B8300E] cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                        >
                          <Icon className="h-3.5 w-3.5 text-[#F04E23]" />
                          {q.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                      msg.role === "user"
                        ? "rounded-br-sm bg-[#141926] font-semibold text-[#FBF7F0]"
                        : msg.isError
                        ? "rounded-bl-sm border border-rose-300 bg-rose-50 text-rose-800"
                        : msg.unconfigured
                        ? "rounded-bl-sm border border-[#fdba74] bg-[#fff7ed] text-[#1e293b]"
                        : "rounded-bl-sm border border-[#E8DFCF] bg-white text-[#1e293b] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    }`}
                  >
                    <div className="whitespace-pre-line">{msg.text}</div>
                    {msg.toolResults?.map((tr, i) => (
                      <ToolCards key={`${msg.id}-t-${i}`} tool={tr} />
                    ))}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-[#E8DFCF] bg-white px-4 py-3 shadow-xs dark:border-slate-700 dark:bg-slate-800">
                  <span className="h-2 w-2 rounded-full bg-[#F04E23] animate-bounce [animation-delay:-0.25s]" />
                  <span className="h-2 w-2 rounded-full bg-[#FF7A45] animate-bounce [animation-delay:-0.12s]" />
                  <span className="h-2 w-2 rounded-full bg-[#141926] dark:bg-white animate-bounce" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex shrink-0 items-center gap-2 border-t border-[#E8DFCF] bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              placeholder="Ask about low stock, expiry, or Dolo 650..."
              className="flex-1 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3.5 py-2.5 text-xs text-[#141926] outline-none transition focus:border-[#F04E23] focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C4320F] text-white shadow-sm transition hover:bg-[#A3280B] disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Circular FAB Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close Gemini AI Assistant" : "Open Gemini AI Assistant"}
        title="AuraCare Gemini AI Assistant"
        className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#141926] via-[#261a24] to-[#F04E23] text-white shadow-xl shadow-[#F04E23]/35 ring-2 ring-[#FF7A45]/60 transition-all duration-300 hover:scale-110 hover:shadow-2xl hover:shadow-[#F04E23]/50 active:scale-95 cursor-pointer"
      >
        {!open && (
          <span
            className="pointer-events-none absolute inset-0 rounded-full bg-[#F04E23]/30 animate-ping"
            aria-hidden="true"
          />
        )}
        {open ? (
          <X className="relative h-6 w-6 transition-transform duration-200" />
        ) : (
          <GeminiSparkleIcon className="relative h-7 w-7 text-white transition-transform duration-300 group-hover:rotate-12" />
        )}
      </button>
    </div>
  );
}

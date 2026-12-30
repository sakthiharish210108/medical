import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  History,
  IndianRupee,
  Mail,
  PackagePlus,
  Phone,
  Pill,
  Plus,
  Printer,
  ReceiptIndianRupee,
  RefreshCw,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/gst";
import { ALLOWED_DEMO_PHONES, CLINIC_NAME } from "@/lib/clinic";
import { getTodayDateString } from "@/lib/queue";

interface MedicineItem {
  id: string;
  sku: string;
  brandName: string;
  genericName: string;
  category: string;
  strength: string;
  batchNumber: string;
  manufacturer: string;
  supplierId: string | null;
  supplierName: string;
  supplierPhone: string;
  purchasePrice: number;
  mrp: number;
  gstApplicable: boolean;
  reorderLevel: number;
  stockQty: number;
  unit: string;
  expiryDate: string;
  daysLeft: number;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  expiryStatus: "OK" | "EXPIRING_60" | "EXPIRING_30" | "EXPIRED";
}

interface SupplierItem {
  id: string;
  supplierCode: string;
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
  drugLicenseNo: string;
  suppliedBrands: string[];
  status: "ACTIVE" | "INACTIVE";
  medicineCount: number;
  billCount: number;
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
}

interface PaymentEntry {
  id: string;
  amount: number;
  paymentMode: string;
  paymentDate: string;
  referenceNote: string;
  recordedBy: string;
}

interface BillItem {
  id: string;
  invoiceNo: string;
  supplierId: string;
  supplierName: string;
  supplierPhone: string;
  supplierGstin: string;
  itemsSummary: string;
  billDate: string;
  dueDate: string;
  subtotal: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentMode: string;
  status: "PAID" | "PARTIAL" | "PENDING";
  notes: string;
  payments: PaymentEntry[];
}

interface MovementItem {
  id: string;
  brandName: string;
  genericName: string;
  batchNumber: string;
  supplierName: string;
  movementType: "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT";
  quantity: number;
  previousStock: number;
  newStock: number;
  unitPrice: number;
  referenceNo: string;
  notes: string;
  performedBy: string;
  createdAt: string;
}

interface SupplierHistoryData {
  supplier: SupplierItem;
  batches: Array<{
    id: string;
    brandName: string;
    genericName: string;
    manufacturer: string;
    batchNumber: string;
    quantity: number;
    unitPrice: number;
    totalValue: number;
    referenceNo: string;
    notes: string;
    date: string;
  }>;
  brandBreakdown: Array<{
    brandName: string;
    totalQty: number;
    totalValue: number;
    batches: number;
  }>;
  bills: BillItem[];
  summary: {
    totalPurchaseValue: number;
    totalPaid: number;
    totalBalanceDue: number;
    totalBatches: number;
  };
}

interface OverviewStats {
  totalMedicines: number;
  totalSuppliers: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiredCount: number;
  expiring30Count: number;
  expiring60Count: number;
  totalAlertCount: number;
  inventoryValue: number;
  totalSupplierDue: number;
  totalSupplierPaid: number;
  pendingBillsCount: number;
}

type TabKey = "medicines" | "expiry" | "suppliers" | "bills" | "movements";
const CATEGORIES = ["ALL", "Tablets", "Capsules", "Syrups", "Injections", "Ointments", "Drops", "Consumables"];

export default function PharmacyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as TabKey) || "medicines";
  const [tab, setTab] = useState<TabKey>(
    ["medicines", "expiry", "suppliers", "bills", "movements"].includes(initialTab)
      ? initialTab
      : "medicines"
  );

  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierItem[]>([]);
  const [bills, setBills] = useState<BillItem[]>([]);
  const [movements, setMovements] = useState<MovementItem[]>([]);
  const [expiryData, setExpiryData] = useState<{
    expired: MedicineItem[];
    expiring30: MedicineItem[];
    expiring60: MedicineItem[];
  }>({ expired: [], expiring30: [], expiring60: [] });

  const [searchQ, setSearchQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState<"ALL" | "LOW_OR_OUT" | "OUT">("ALL");
  const [billFilter, setBillFilter] = useState<"ALL" | "PAID" | "PARTIAL" | "PENDING">("ALL");
  const [expirySubFilter, setExpirySubFilter] = useState<"ALL" | "EXPIRED" | "30" | "60">("ALL");

  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone?: "ok" | "err" } | null>(null);

  // Modals
  const [showMedModal, setShowMedModal] = useState(false);
  const [editingMed, setEditingMed] = useState<MedicineItem | null>(null);
  const [medForm, setMedForm] = useState({
    brandName: "",
    genericName: "",
    category: "Tablets",
    strength: "",
    batchNumber: "",
    manufacturer: "",
    supplierId: "",
    purchasePrice: "50",
    mrp: "80",
    gstApplicable: true,
    reorderLevel: "20",
    stockQty: "50",
    unit: "Strips",
    expiryDate: "",
  });

  const [stockModal, setStockModal] = useState<{
    type: "IN" | "OUT";
    med: MedicineItem;
  } | null>(null);
  const [stockQty, setStockQty] = useState("20");
  const [stockPrice, setStockPrice] = useState("");
  const [stockBatch, setStockBatch] = useState("");
  const [stockExpiry, setStockExpiry] = useState("");
  const [stockRef, setStockRef] = useState("");
  const [stockNotes, setStockNotes] = useState("");
  const [stockCreateBill, setStockCreateBill] = useState(true);

  const [showSupModal, setShowSupModal] = useState(false);
  const [editingSup, setEditingSup] = useState<SupplierItem | null>(null);
  const [supForm, setSupForm] = useState({
    companyName: "",
    contactPerson: "",
    phone: "6382724913",
    email: "",
    address: "",
    gstin: "",
    drugLicenseNo: "",
    suppliedBrands: "",
    status: "ACTIVE",
  });

  const [historyData, setHistoryData] = useState<SupplierHistoryData | null>(null);

  const [showBillModal, setShowBillModal] = useState(false);
  const [billForm, setBillForm] = useState({
    supplierId: "",
    invoiceNo: "",
    itemsSummary: "",
    billDate: getTodayDateString(),
    dueDate: "",
    subtotal: "",
    applyGst: true,
    notes: "",
  });

  const [paymentModal, setPaymentModal] = useState<BillItem | null>(null);
  const [payForm, setPayForm] = useState({
    amount: "",
    paymentMode: "UPI",
    paymentDate: getTodayDateString(),
    referenceNote: "",
  });

  const [printBill, setPrintBill] = useState<BillItem | null>(null);

  const notify = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    setToast({ text, tone });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const switchTab = (next: TabKey) => {
    setTab(next);
    setSearchParams(next === "medicines" ? {} : { tab: next });
  };

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [ovR, mR, sR, bR, mvR, exR] = await Promise.all([
        fetch("/api/pharmacy/overview", { cache: "no-store" }),
        fetch("/api/pharmacy/medicines", { cache: "no-store" }),
        fetch("/api/pharmacy/suppliers", { cache: "no-store" }),
        fetch("/api/pharmacy/bills", { cache: "no-store" }),
        fetch("/api/pharmacy/movements", { cache: "no-store" }),
        fetch("/api/pharmacy/alerts/expiry", { cache: "no-store" }),
      ]);
      if (ovR.ok) setOverview(await ovR.json());
      if (mR.ok) setMedicines((await mR.json()).medicines || []);
      if (sR.ok) setSuppliers((await sR.json()).suppliers || []);
      if (bR.ok) setBills((await bR.json()).bills || []);
      if (mvR.ok) setMovements((await mvR.json()).movements || []);
      if (exR.ok) {
        const ex = await exR.json();
        setExpiryData({
          expired: ex.expired || [],
          expiring30: ex.expiring30 || [],
          expiring60: ex.expiring60 || [],
        });
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const param = searchParams.get("tab") as TabKey;
    if (param && ["medicines", "expiry", "suppliers", "bills", "movements"].includes(param)) {
      setTab(param);
    }
  }, [searchParams]);

  const filteredMeds = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return medicines.filter((m) => {
      if (categoryFilter !== "ALL" && m.category !== categoryFilter) return false;
      if (stockFilter === "LOW_OR_OUT" && m.stockStatus === "IN_STOCK") return false;
      if (stockFilter === "OUT" && m.stockStatus !== "OUT_OF_STOCK") return false;
      if (q) {
        const hay = `${m.brandName} ${m.genericName} ${m.sku} ${m.batchNumber} ${m.manufacturer} ${m.supplierName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [medicines, searchQ, categoryFilter, stockFilter]);

  const filteredExpiry = useMemo(() => {
    if (expirySubFilter === "EXPIRED") return expiryData.expired;
    if (expirySubFilter === "30") return expiryData.expiring30;
    if (expirySubFilter === "60") return expiryData.expiring60;
    return [...expiryData.expired, ...expiryData.expiring30, ...expiryData.expiring60];
  }, [expiryData, expirySubFilter]);

  const filteredBills = useMemo(() => {
    if (billFilter === "ALL") return bills;
    return bills.filter((b) => b.status === billFilter);
  }, [bills, billFilter]);

  function openAddMed() {
    setEditingMed(null);
    setMedForm({
      brandName: "",
      genericName: "",
      category: "Tablets",
      strength: "",
      batchNumber: "",
      manufacturer: "",
      supplierId: suppliers[0]?.id || "",
      purchasePrice: "",
      mrp: "",
      gstApplicable: true,
      reorderLevel: "20",
      stockQty: "50",
      unit: "Strips",
      expiryDate: "",
    });
    setShowMedModal(true);
  }

  function openEditMed(m: MedicineItem) {
    setEditingMed(m);
    setMedForm({
      brandName: m.brandName,
      genericName: m.genericName,
      category: m.category,
      strength: m.strength,
      batchNumber: m.batchNumber,
      manufacturer: m.manufacturer,
      supplierId: m.supplierId || "",
      purchasePrice: String(m.purchasePrice),
      mrp: String(m.mrp),
      gstApplicable: m.gstApplicable,
      reorderLevel: String(m.reorderLevel),
      stockQty: String(m.stockQty),
      unit: m.unit,
      expiryDate: m.expiryDate,
    });
    setShowMedModal(true);
  }

  async function saveMedicine(e: React.FormEvent) {
    e.preventDefault();
    const url = editingMed
      ? `/api/pharmacy/medicines/${editingMed.id}`
      : "/api/pharmacy/medicines";
    const method = editingMed ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(medForm),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Could not save medicine.", "err");
      return;
    }
    notify(editingMed ? "Medicine updated." : `${json.medicine.brandName} added to pharmacy.`);
    setShowMedModal(false);
    await loadAll();
  }

  function openStockModal(type: "IN" | "OUT", med: MedicineItem) {
    setStockModal({ type, med });
    setStockQty(type === "IN" ? String(Math.max(20, med.reorderLevel)) : "1");
    setStockPrice(String(med.purchasePrice));
    setStockBatch(med.batchNumber);
    setStockExpiry(med.expiryDate);
    setStockRef("");
    setStockNotes(
      type === "IN"
        ? `Reorder shipment received for ${med.brandName}`
        : `Dispensed from pharmacy`
    );
    setStockCreateBill(type === "IN" && Boolean(med.supplierId));
  }

  async function submitStockAction(e: React.FormEvent) {
    e.preventDefault();
    if (!stockModal) return;
    const { type, med } = stockModal;
    const endpoint =
      type === "IN"
        ? `/api/pharmacy/medicines/${med.id}/stock-in`
        : `/api/pharmacy/medicines/${med.id}/stock-out`;
    const body =
      type === "IN"
        ? {
            quantity: Number(stockQty),
            unitPrice: Number(stockPrice),
            supplierId: med.supplierId,
            batchNumber: stockBatch,
            expiryDate: stockExpiry,
            referenceNo: stockRef,
            notes: stockNotes,
            createBill: stockCreateBill,
          }
        : {
            quantity: Number(stockQty),
            referenceNo: stockRef,
            notes: stockNotes,
          };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Stock update failed.", "err");
      return;
    }
    notify(
      type === "IN"
        ? `Stock increased! ${med.brandName} is now ${json.medicine.stockQty} ${med.unit}${
            json.bill ? ` (Bill ${json.bill.invoiceNo} created)` : ""
          }.`
        : `Stock deducted! ${med.brandName} is now ${json.medicine.stockQty} ${med.unit}.`
    );
    setStockModal(null);
    await loadAll();
  }

  function openAddSup() {
    setEditingSup(null);
    setSupForm({
      companyName: "",
      contactPerson: "",
      phone: "6382724913",
      email: "",
      address: "",
      gstin: "",
      drugLicenseNo: "",
      suppliedBrands: "",
      status: "ACTIVE",
    });
    setShowSupModal(true);
  }

  function openEditSup(s: SupplierItem) {
    setEditingSup(s);
    setSupForm({
      companyName: s.companyName,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      address: s.address,
      gstin: s.gstin,
      drugLicenseNo: s.drugLicenseNo,
      suppliedBrands: s.suppliedBrands.join(", "),
      status: s.status,
    });
    setShowSupModal(true);
  }

  async function saveSupplier(e: React.FormEvent) {
    e.preventDefault();
    const url = editingSup
      ? `/api/pharmacy/suppliers/${editingSup.id}`
      : "/api/pharmacy/suppliers";
    const method = editingSup ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(supForm),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Could not save supplier.", "err");
      return;
    }
    notify(editingSup ? "Supplier updated." : "New supplier added.");
    setShowSupModal(false);
    await loadAll();
  }

  async function openSupplierHistory(s: SupplierItem) {
    const res = await fetch(`/api/pharmacy/suppliers/${s.id}/history`, {
      cache: "no-store",
    });
    if (!res.ok) {
      notify("Unable to load supplier history.", "err");
      return;
    }
    setHistoryData(await res.json());
  }

  async function submitBill(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/pharmacy/bills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(billForm),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Could not create supplier bill.", "err");
      return;
    }
    notify(`Invoice ${json.bill.invoice_no} created.`);
    setShowBillModal(false);
    await loadAll();
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentModal) return;
    const res = await fetch(`/api/pharmacy/bills/${paymentModal.id}/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payForm),
    });
    const json = await res.json();
    if (!res.ok) {
      notify(json.error || "Payment failed.", "err");
      return;
    }
    notify(
      `Recorded payment of ${formatINR(Number(payForm.amount))} for ${paymentModal.invoiceNo}. Status: ${json.bill.status}.`
    );
    setPaymentModal(null);
    await loadAll();
  }

  function handlePrintBill(bill: BillItem) {
    setPrintBill(bill);
    setTimeout(() => {
      document.body.classList.add("printing-bill");
      window.print();
      setTimeout(() => {
        document.body.classList.remove("printing-bill");
      }, 400);
    }, 100);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141926] flex items-center gap-2">
            <Pill className="h-6 w-6 text-[#F04E23]" />
            Pharmacy &amp; Supplier Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Essential tablets &amp; brands catalog, live stock-in/out tracking, expiry alerts,
            supplier history, and 5% GST invoice &amp; payment management.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DFCF] bg-white px-3.5 py-2 text-xs font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Sync
          </button>
          <button
            type="button"
            onClick={openAddSup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#141926] bg-white px-3.5 py-2 text-xs font-bold text-[#141926] hover:bg-[#141926] hover:text-[#FBF7F0] transition cursor-pointer"
          >
            <Building2 className="h-3.5 w-3.5" />
            Add Supplier
          </button>
          <button
            type="button"
            onClick={openAddMed}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-4 py-2 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Medicine
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-bold shadow-lg ${
            toast.tone === "err"
              ? "bg-rose-700 text-white"
              : "bg-[#141926] text-[#FBF7F0] ring-1 ring-[#F04E23]/50"
          }`}
        >
          {toast.tone === "err" ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF7A45]" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Prominent Expiry Notification Banner */}
      {overview && overview.totalAlertCount > 0 && tab !== "expiry" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              Expiry Notification: {overview.expiredCount} Expired · {overview.expiring30Count}{" "}
              Expiring ≤30 days · {overview.expiring60Count} Expiring ≤60 days
            </span>
          </div>
          <button
            type="button"
            onClick={() => switchTab("expiry")}
            className="rounded-xl bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700 cursor-pointer"
          >
            Review Expiry Alerts →
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#E8DFCF] bg-white p-4">
          <div className="text-[11px] font-semibold text-slate-600">Total Brands</div>
          <div className="mt-1 text-2xl font-black text-[#141926]">
            {overview?.totalMedicines ?? 0}
          </div>
          <div className="text-[10.5px] text-slate-600">
            Value: {formatINR(overview?.inventoryValue ?? 0)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            switchTab("medicines");
            setStockFilter("LOW_OR_OUT");
          }}
          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-left hover:border-amber-400 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-amber-800">Low / Out of Stock</div>
          <div className="mt-1 text-2xl font-black text-amber-900">
            {(overview?.lowStockCount ?? 0) + (overview?.outOfStockCount ?? 0)}
          </div>
          <div className="text-[10.5px] text-amber-700">
            {overview?.outOfStockCount ?? 0} Out · {overview?.lowStockCount ?? 0} Low
          </div>
        </button>
        <button
          type="button"
          onClick={() => switchTab("expiry")}
          className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-left hover:border-rose-400 cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-rose-800">Expiry Alerts</div>
          <div className="mt-1 text-2xl font-black text-rose-700">
            {overview?.totalAlertCount ?? 0}
          </div>
          <div className="text-[10.5px] text-rose-700">
            {overview?.expiredCount ?? 0} Expired · {overview?.expiring30Count ?? 0} ≤30d
          </div>
        </button>
        <button
          type="button"
          onClick={() => switchTab("suppliers")}
          className="rounded-2xl border border-[#E8DFCF] bg-white p-4 text-left hover:border-[#F04E23] cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-slate-600">Active Suppliers</div>
          <div className="mt-1 text-2xl font-black text-[#141926]">
            {overview?.totalSuppliers ?? 0}
          </div>
          <div className="text-[10.5px] text-[#B8300E] font-semibold">Click for history</div>
        </button>
        <button
          type="button"
          onClick={() => switchTab("bills")}
          className="rounded-2xl border border-[#F5D5C8] bg-[#FFF4E6]/80 p-4 text-left hover:border-[#F04E23] cursor-pointer"
        >
          <div className="text-[11px] font-semibold text-[#9E2A0E]">Supplier Dues</div>
          <div className="mt-1 text-xl font-black text-[#F04E23]">
            {formatINR(overview?.totalSupplierDue ?? 0)}
          </div>
          <div className="text-[10.5px] text-[#9E2A0E]">
            {overview?.pendingBillsCount ?? 0} unpaid/partial bills
          </div>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-[#E8DFCF] bg-white p-2 shadow-xs">
        {(
          [
            { key: "medicines", label: "Medicines & Stock", icon: Pill },
            {
              key: "expiry",
              label: `Expiry Alerts (${overview?.totalAlertCount ?? 0})`,
              icon: AlertTriangle,
            },
            { key: "suppliers", label: "Suppliers & History", icon: Building2 },
            { key: "bills", label: "Supplier Bills & Payments", icon: ReceiptIndianRupee },
            { key: "movements", label: "Stock Movements", icon: History },
          ] as Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          const isExpiry = t.key === "expiry";
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => switchTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-bold transition cursor-pointer ${
                active
                  ? "bg-[#141926] text-white shadow-xs"
                  : isExpiry
                  ? "border border-[#fdba74] bg-[#fff7ed] text-[#dc2626] hover:bg-[#ffedd5] hover:text-[#b91c1c]"
                  : "text-[#1e293b] hover:bg-[#FBF7F0] hover:text-[#141926]"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active
                    ? "text-[#F04E23]"
                    : isExpiry
                    ? "text-[#ea580c]"
                    : "text-[#334155]"
                }`}
              />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Medicines & Live Stock */}
      {tab === "medicines" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E8DFCF] bg-white p-3">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#F04E23]" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search brand, salt/generic, batch, or supplier..."
                className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#F04E23]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === "ALL" ? "All Categories" : c}
                </option>
              ))}
            </select>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as "ALL" | "LOW_OR_OUT" | "OUT")}
              className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">All Stock Levels</option>
              <option value="LOW_OR_OUT">Low / Out of Stock</option>
              <option value="OUT">Out of Stock Only</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E8DFCF] bg-white shadow-xs">
            <table className="w-full min-w-[900px] text-xs">
              <thead className="bg-[#141926] text-[#FBF7F0]">
                <tr>
                  <th className="px-3.5 py-2.5 text-left font-bold">Brand / Generic</th>
                  <th className="px-3.5 py-2.5 text-left font-bold">Category &amp; Batch</th>
                  <th className="px-3.5 py-2.5 text-left font-bold">Supplier</th>
                  <th className="px-3.5 py-2.5 text-right font-bold">Buy / MRP (5% GST)</th>
                  <th className="px-3.5 py-2.5 text-center font-bold">Stock Qty</th>
                  <th className="px-3.5 py-2.5 text-left font-bold">Expiry</th>
                  <th className="px-3.5 py-2.5 text-right font-bold">Stock Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFCF]/70">
                {filteredMeds.map((m) => (
                  <tr
                    key={m.id}
                    className={
                      m.stockStatus === "OUT_OF_STOCK"
                        ? "bg-rose-50/60"
                        : m.expiryStatus === "EXPIRED"
                        ? "bg-rose-50/40"
                        : m.stockStatus === "LOW_STOCK"
                        ? "bg-amber-50/40"
                        : "hover:bg-[#FBF7F0]/70"
                    }
                  >
                    <td className="px-3.5 py-3">
                      <button
                        type="button"
                        onClick={() => openEditMed(m)}
                        className="text-left font-bold text-[#141926] hover:text-[#F04E23] cursor-pointer"
                      >
                        {m.brandName} <span className="font-normal text-slate-600">{m.strength}</span>
                      </button>
                      <div className="text-[11px] text-slate-600">
                        {m.genericName} · <span className="text-[#B8300E]">{m.manufacturer}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <span className="rounded bg-[#FFF4E6] px-1.5 py-0.5 text-[10px] font-bold text-[#9E2A0E]">
                        {m.category}
                      </span>
                      <div className="mt-1 font-mono text-[10.5px] text-slate-600">
                        {m.batchNumber}
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-[#141926]">
                        {m.supplierName || "Unassigned"}
                      </div>
                      {m.supplierPhone && (
                        <a
                          href={`tel:${m.supplierPhone}`}
                          className="font-mono text-[10.5px] text-[#B8300E] hover:underline"
                        >
                          {m.supplierPhone}
                        </a>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <div className="font-bold text-[#141926]">
                        {formatINR(m.purchasePrice)} / {formatINR(m.mrp)}
                      </div>
                      <div className="text-[10px] text-emerald-800 font-semibold">
                        {m.gstApplicable ? "5% GST" : "0% Exempt"}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-center">
                      <div className="text-sm font-black text-[#141926]">
                        {m.stockQty} <span className="text-[10px] font-normal">{m.unit}</span>
                      </div>
                      {m.stockStatus === "OUT_OF_STOCK" && (
                        <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[9.5px] font-bold text-white">
                          OUT OF STOCK
                        </span>
                      )}
                      {m.stockStatus === "LOW_STOCK" && (
                        <span className="rounded-full bg-amber-700 px-2 py-0.5 text-[9.5px] font-bold text-white">
                          LOW (min {m.reorderLevel})
                        </span>
                      )}
                      {m.stockStatus === "IN_STOCK" && (
                        <span className="text-[10px] text-emerald-800 font-semibold">OK</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="font-semibold text-[#141926]">{m.expiryDate}</div>
                      {m.expiryStatus === "EXPIRED" && (
                        <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                          EXPIRED ({Math.abs(m.daysLeft)}d ago)
                        </span>
                      )}
                      {m.expiryStatus === "EXPIRING_30" && (
                        <span className="rounded bg-amber-700 px-1.5 py-0.5 text-[9.5px] font-bold text-white">
                          {m.daysLeft}d left
                        </span>
                      )}
                      {m.expiryStatus === "EXPIRING_60" && (
                        <span className="rounded bg-[#FFF4E6] px-1.5 py-0.5 text-[9.5px] font-bold text-[#9E2A0E] border border-[#F6C8A8]">
                          {m.daysLeft}d left
                        </span>
                      )}
                      {m.expiryStatus === "OK" && (
                        <span className="text-[10px] text-slate-600">{m.daysLeft}d left</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openStockModal("IN", m)}
                          className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800 cursor-pointer"
                        >
                          <ArrowDownLeft className="h-3 w-3" />
                          {m.stockStatus !== "IN_STOCK" ? "Reorder" : "Stock-In"}
                        </button>
                        <button
                          type="button"
                          disabled={m.stockQty <= 0}
                          onClick={() => openStockModal("OUT", m)}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#141926] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#F04E23] disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUpRight className="h-3 w-3" />
                          Dispense
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Expiry Alerts */}
      {tab === "expiry" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "ALL", label: `All Alerts (${overview?.totalAlertCount ?? 0})` },
                { key: "EXPIRED", label: `Expired (${expiryData.expired.length})` },
                { key: "30", label: `≤ 30 Days (${expiryData.expiring30.length})` },
                { key: "60", label: `31 – 60 Days (${expiryData.expiring60.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setExpirySubFilter(f.key)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  expirySubFilter === f.key
                    ? "bg-[#141926] text-[#FBF7F0]"
                    : "border border-[#E8DFCF] bg-white text-slate-600"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredExpiry.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl border p-4 space-y-2 ${
                  m.expiryStatus === "EXPIRED"
                    ? "border-rose-300 bg-rose-50"
                    : m.expiryStatus === "EXPIRING_30"
                    ? "border-amber-300 bg-amber-50"
                    : "border-[#F5D5C8] bg-[#FFF4E6]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#141926]">
                      {m.brandName} ({m.strength})
                    </h3>
                    <div className="text-xs text-slate-600">
                      {m.genericName} · Batch <span className="font-mono font-bold">{m.batchNumber}</span>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-black text-white ${
                      m.expiryStatus === "EXPIRED"
                        ? "bg-rose-600"
                        : m.expiryStatus === "EXPIRING_30"
                        ? "bg-amber-700"
                        : "bg-[#F04E23]"
                    }`}
                  >
                    {m.daysLeft < 0 ? `EXPIRED ${Math.abs(m.daysLeft)}d ago` : `${m.daysLeft}d left`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 pt-1">
                  <span>
                    Remaining: <strong>{m.stockQty} {m.unit}</strong> · Expiry: <strong>{m.expiryDate}</strong>
                  </span>
                  <span>Supplier: <strong>{m.supplierName || "—"}</strong></span>
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openStockModal("IN", m)}
                    className="rounded-lg bg-[#141926] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#F04E23] cursor-pointer"
                  >
                    Replace Batch / Reorder
                  </button>
                  {m.supplierPhone && (
                    <a
                      href={`tel:${m.supplierPhone}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#E8DFCF] bg-white px-3 py-1 text-[11px] font-bold text-[#141926]"
                    >
                      <Phone className="h-3 w-3 text-[#F04E23]" />
                      Call Supplier
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
          {filteredExpiry.length === 0 && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center text-xs font-semibold text-emerald-800">
              No expired or expiring tablets in this filter window!
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Supplier Directory & Full History */}
      {tab === "suppliers" && (
        <div className="grid gap-4 md:grid-cols-2">
          {suppliers.map((s) => (
            <div
              key={s.id}
              className="rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs space-y-3 hover:border-[#F04E23]/60 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-[10.5px] font-bold text-[#B8300E]">
                    {s.supplierCode}
                  </div>
                  <h3 className="text-base font-extrabold text-[#141926]">{s.companyName}</h3>
                  <div className="text-xs text-slate-600">Contact: {s.contactPerson || "—"}</div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    s.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {s.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {s.suppliedBrands.map((b) => (
                  <span
                    key={b}
                    className="rounded-full bg-[#FFF4E6] px-2.5 py-0.5 text-[10px] font-bold text-[#9E2A0E] border border-[#F6C8A8]"
                  >
                    {b}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#FBF7F0] p-3 text-center text-[11px]">
                <div>
                  <span className="block text-slate-600">Total Billed</span>
                  <strong className="text-[#141926]">{formatINR(s.totalBilled)}</strong>
                </div>
                <div>
                  <span className="block text-slate-600">Paid</span>
                  <strong className="text-emerald-800">{formatINR(s.totalPaid)}</strong>
                </div>
                <div>
                  <span className="block text-slate-600">Balance Due</span>
                  <strong className="text-[#F04E23]">{formatINR(s.totalDue)}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <a
                  href={`tel:${s.phone}`}
                  className="inline-flex items-center gap-1 font-mono font-semibold text-[#141926] hover:text-[#F04E23]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#F04E23]" />
                  {s.phone}
                </a>
                {s.email && (
                  <a
                    href={`mailto:${s.email}`}
                    className="inline-flex items-center gap-1 font-semibold text-[#141926] hover:text-[#F04E23] truncate"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#F04E23]" />
                    {s.email}
                  </a>
                )}
              </div>

              <div className="text-[10.5px] text-slate-600">
                GSTIN: <span className="font-mono">{s.gstin || "—"}</span> · DL:{" "}
                <span className="font-mono">{s.drugLicenseNo || "—"}</span>
              </div>

              <div className="flex gap-2 border-t border-[#E8DFCF]/70 pt-3">
                <button
                  type="button"
                  onClick={() => openSupplierHistory(s)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141926] py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition cursor-pointer"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  View Full Supplier History
                </button>
                <button
                  type="button"
                  onClick={() => openEditSup(s)}
                  className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
                >
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: Supplier Bills & Payments */}
      {tab === "bills" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {(["ALL", "PENDING", "PARTIAL", "PAID"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBillFilter(st)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                    billFilter === st
                      ? "bg-[#141926] text-[#FBF7F0]"
                      : "border border-[#E8DFCF] bg-white text-slate-600"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setBillForm({
                  supplierId: suppliers[0]?.id || "",
                  invoiceNo: "",
                  itemsSummary: "",
                  billDate: getTodayDateString(),
                  dueDate: "",
                  subtotal: "",
                  applyGst: true,
                  notes: "",
                });
                setShowBillModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4320F] px-4 py-2 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Supplier Bill
            </button>
          </div>

          <div className="space-y-3">
            {filteredBills.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-[#E8DFCF] bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-black text-[#141926]">
                        {b.invoiceNo}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                          b.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : b.status === "PARTIAL"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {b.status}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#B8300E]">
                      {b.supplierName} · Bill {b.billDate} · Due {b.dueDate || "—"}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">{b.itemsSummary}</div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="text-slate-600">
                      Subtotal {formatINR(b.subtotal)} + 5% GST {formatINR(b.gstAmount)}
                    </div>
                    <div className="text-lg font-black text-[#141926]">
                      {formatINR(b.totalAmount)}
                    </div>
                    <div className="text-[11px] font-semibold">
                      <span className="text-emerald-800">Paid {formatINR(b.paidAmount)}</span> ·{" "}
                      <span className="text-[#F04E23]">Due {formatINR(b.balanceDue)}</span>
                    </div>
                  </div>
                </div>

                {b.payments.length > 0 && (
                  <div className="rounded-xl bg-[#FBF7F0] p-3 text-[11px] space-y-1">
                    <div className="font-bold text-[#141926]">Payment History</div>
                    {b.payments.map((p) => (
                      <div key={p.id} className="flex flex-wrap justify-between gap-2 text-slate-600">
                        <span>
                          {p.paymentDate} · <strong>{p.paymentMode}</strong> · {p.referenceNote || "Payment recorded"}
                        </span>
                        <strong className="text-emerald-800">{formatINR(p.amount)}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {b.status !== "PAID" && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentModal(b);
                        setPayForm({
                          amount: String(b.balanceDue),
                          paymentMode: "UPI",
                          paymentDate: getTodayDateString(),
                          referenceNote: "",
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#141926] px-3.5 py-2 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] transition cursor-pointer"
                    >
                      <IndianRupee className="h-3.5 w-3.5" />
                      Record Payment
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePrintBill(b)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3.5 py-2 text-xs font-bold text-[#141926] hover:border-[#F04E23] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Bill Summary
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: Stock Movements Log */}
      {tab === "movements" && (
        <div className="overflow-x-auto rounded-2xl border border-[#E8DFCF] bg-white shadow-xs">
          <table className="w-full min-w-[780px] text-xs">
            <thead className="bg-[#141926] text-[#FBF7F0]">
              <tr>
                <th className="px-3.5 py-2.5 text-left font-bold">Date</th>
                <th className="px-3.5 py-2.5 text-left font-bold">Type</th>
                <th className="px-3.5 py-2.5 text-left font-bold">Medicine / Batch</th>
                <th className="px-3.5 py-2.5 text-center font-bold">Qty Change</th>
                <th className="px-3.5 py-2.5 text-center font-bold">Before → After</th>
                <th className="px-3.5 py-2.5 text-left font-bold">Supplier / Ref</th>
                <th className="px-3.5 py-2.5 text-left font-bold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFCF]/70">
              {movements.map((mv) => (
                <tr key={mv.id} className="hover:bg-[#FBF7F0]/60">
                  <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600">
                    {mv.createdAt ? new Date(mv.createdAt).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        mv.movementType === "STOCK_IN"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-[#FFEAE3] text-[#B8300E]"
                      }`}
                    >
                      {mv.movementType === "STOCK_IN" ? "STOCK IN" : "STOCK OUT"}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-bold text-[#141926]">{mv.brandName}</div>
                    <div className="font-mono text-[10px] text-slate-600">{mv.batchNumber}</div>
                  </td>
                  <td className="px-3.5 py-2.5 text-center font-black">
                    <span className={mv.movementType === "STOCK_IN" ? "text-emerald-800" : "text-[#F04E23]"}>
                      {mv.movementType === "STOCK_IN" ? `+${mv.quantity}` : `-${mv.quantity}`}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-center font-mono text-[11px]">
                    {mv.previousStock} → <strong>{mv.newStock}</strong>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold">{mv.supplierName}</div>
                    <div className="font-mono text-[10px] text-slate-600">{mv.referenceNo}</div>
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-600">{mv.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Hidden Printable Bill Summary */}
      {printBill && (
        <div
          id="supplier-bill-print"
          className="hidden print:block rounded-2xl border-2 border-black bg-white p-6 text-black"
        >
          <div className="flex items-center justify-between border-b-2 border-black pb-3">
            <div>
              <div className="text-xl font-black">{CLINIC_NAME}</div>
              <div className="text-xs">Supplier Invoice Summary · 5% GST Pharmacy Account</div>
            </div>
            <div className="text-right">
              <div className="font-mono text-lg font-black">{printBill.invoiceNo}</div>
              <div className="text-xs">Status: {printBill.status}</div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div><strong>Supplier:</strong> {printBill.supplierName}</div>
              <div><strong>Phone:</strong> {printBill.supplierPhone}</div>
              <div><strong>GSTIN:</strong> {printBill.supplierGstin || "—"}</div>
            </div>
            <div className="text-right">
              <div><strong>Bill Date:</strong> {printBill.billDate}</div>
              <div><strong>Due Date:</strong> {printBill.dueDate || "—"}</div>
            </div>
          </div>
          <div className="mt-4 border-t border-b border-black py-3 text-xs">
            <strong>Items:</strong> {printBill.itemsSummary}
          </div>
          <div className="mt-4 space-y-1 text-right text-xs">
            <div>Subtotal: {formatINR(printBill.subtotal)}</div>
            <div>GST (5%): {formatINR(printBill.gstAmount)}</div>
            <div className="text-base font-black">Total: {formatINR(printBill.totalAmount)}</div>
            <div>Paid: {formatINR(printBill.paidAmount)}</div>
            <div className="font-bold">Balance Due: {formatINR(printBill.balanceDue)}</div>
          </div>
        </div>
      )}

      {/* Stock-In / Stock-Out Modal */}
      {stockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={submitStockAction}
            className="w-full max-w-md rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926] flex items-center gap-2">
                <PackagePlus className="h-4 w-4 text-[#F04E23]" />
                {stockModal.type === "IN" ? "Receive Stock / Reorder" : "Dispense / Deduct Stock"}
              </h3>
              <button type="button" onClick={() => setStockModal(null)} className="text-slate-600 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl bg-[#FBF7F0] p-3 text-xs">
              <div className="font-bold text-[#141926]">{stockModal.med.brandName}</div>
              <div>Current Stock: <strong>{stockModal.med.stockQty} {stockModal.med.unit}</strong></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Quantity *</label>
                <input required type="number" min={1} value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              </div>
              {stockModal.type === "IN" && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold">Unit Buy Price (₹)</label>
                  <input type="number" step="0.01" min={0} value={stockPrice} onChange={(e) => setStockPrice(e.target.value)} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
                </div>
              )}
            </div>
            {stockModal.type === "IN" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">Batch No.</label>
                    <input value={stockBatch} onChange={(e) => setStockBatch(e.target.value)} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">Expiry Date</label>
                    <input type="date" value={stockExpiry} onChange={(e) => setStockExpiry(e.target.value)} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-[#141926] cursor-pointer">
                  <input type="checkbox" checked={stockCreateBill} onChange={(e) => setStockCreateBill(e.target.checked)} className="accent-[#F04E23]" />
                  Auto-generate Supplier Bill (with 5% GST)
                </label>
              </>
            )}
            <input placeholder="Reference / PO / Rx No." value={stockRef} onChange={(e) => setStockRef(e.target.value)} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            <input placeholder="Notes" value={stockNotes} onChange={(e) => setStockNotes(e.target.value)} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            <button type="submit" className={`w-full rounded-xl py-2.5 text-xs font-bold text-white cursor-pointer ${stockModal.type === "IN" ? "bg-emerald-700 hover:bg-emerald-800" : "bg-[#141926] hover:bg-[#C4320F]"}`}>
              {stockModal.type === "IN" ? "Confirm Stock-In (Auto Increase)" : "Confirm Dispense (Auto Decrease)"}
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Medicine Modal */}
      {showMedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C101A]/65 p-4 backdrop-blur-xs">
          <form onSubmit={saveMedicine} className="my-auto w-full max-w-lg rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">
                {editingMed ? `Edit ${editingMed.brandName}` : "Add Essential Medicine / Brand"}
              </h3>
              <button type="button" onClick={() => setShowMedModal(false)} className="text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Brand Name *" value={medForm.brandName} onChange={(e) => setMedForm({ ...medForm, brandName: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input required placeholder="Generic / Salt Name *" value={medForm.genericName} onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <select value={medForm.category} onChange={(e) => setMedForm({ ...medForm, category: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs">
                {CATEGORIES.filter((c) => c !== "ALL").map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input placeholder="Strength (e.g. 650 mg)" value={medForm.strength} onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input required placeholder="Batch Number *" value={medForm.batchNumber} onChange={(e) => setMedForm({ ...medForm, batchNumber: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input placeholder="Manufacturer" value={medForm.manufacturer} onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <select value={medForm.supplierId} onChange={(e) => setMedForm({ ...medForm, supplierId: e.target.value })} className="col-span-2 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs">
                <option value="">Select Supplier (optional)</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.companyName}</option>)}
              </select>
              <input required type="number" step="0.01" placeholder="Purchase Price ₹" value={medForm.purchasePrice} onChange={(e) => setMedForm({ ...medForm, purchasePrice: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input required type="number" step="0.01" placeholder="MRP ₹" value={medForm.mrp} onChange={(e) => setMedForm({ ...medForm, mrp: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input required type="number" placeholder="Reorder Level" value={medForm.reorderLevel} onChange={(e) => setMedForm({ ...medForm, reorderLevel: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              {!editingMed && (
                <input required type="number" placeholder="Opening Stock Qty" value={medForm.stockQty} onChange={(e) => setMedForm({ ...medForm, stockQty: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              )}
              <input required type="date" value={medForm.expiryDate} onChange={(e) => setMedForm({ ...medForm, expiryDate: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input placeholder="Unit (Strips, Bottles...)" value={medForm.unit} onChange={(e) => setMedForm({ ...medForm, unit: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={medForm.gstApplicable} onChange={(e) => setMedForm({ ...medForm, gstApplicable: e.target.checked })} className="accent-[#F04E23]" />
              5% GST Applicable on Medicine
            </label>
            <button type="submit" className="w-full rounded-xl bg-[#C4320F] py-2.5 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer">
              {editingMed ? "Update Medicine" : "Save Medicine"}
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Supplier Modal */}
      {showSupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C101A]/65 p-4 backdrop-blur-xs">
          <form onSubmit={saveSupplier} className="my-auto w-full max-w-lg rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">{editingSup ? "Edit Supplier" : "Add Supplier"}</h3>
              <button type="button" onClick={() => setShowSupModal(false)} className="text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Company Name *" value={supForm.companyName} onChange={(e) => setSupForm({ ...supForm, companyName: e.target.value })} className="col-span-2 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input placeholder="Contact Person" value={supForm.contactPerson} onChange={(e) => setSupForm({ ...supForm, contactPerson: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input required placeholder="Phone *" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <div className="col-span-2 flex flex-wrap gap-2 text-[10px]">
                {ALLOWED_DEMO_PHONES.map((p) => (
                  <button key={p} type="button" onClick={() => setSupForm({ ...supForm, phone: p })} className="rounded-full border border-[#E8DFCF] bg-[#FFF4E6] px-2 py-0.5 font-mono cursor-pointer">{p}</button>
                ))}
              </div>
              <input type="email" placeholder="Email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} className="col-span-2 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input placeholder="Address" value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} className="col-span-2 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input placeholder="GSTIN" value={supForm.gstin} onChange={(e) => setSupForm({ ...supForm, gstin: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input placeholder="Drug License No." value={supForm.drugLicenseNo} onChange={(e) => setSupForm({ ...supForm, drugLicenseNo: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input placeholder="Supplied Brands (comma-separated)" value={supForm.suppliedBrands} onChange={(e) => setSupForm({ ...supForm, suppliedBrands: e.target.value })} className="col-span-2 rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="w-full rounded-xl bg-[#141926] py-2.5 text-xs font-bold text-[#FBF7F0] hover:bg-[#F04E23] cursor-pointer">
              {editingSup ? "Update Supplier" : "Save Supplier"}
            </button>
          </form>
        </div>
      )}

      {/* Full Supplier History Modal */}
      {historyData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0C101A]/70 p-4 backdrop-blur-xs">
          <div className="my-auto w-full max-w-3xl rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#E8DFCF] pb-3">
              <div>
                <div className="font-mono text-xs font-bold text-[#B8300E]">{historyData.supplier.supplierCode}</div>
                <h3 className="text-xl font-black text-[#141926]">{historyData.supplier.companyName}</h3>
                <div className="text-xs text-slate-600">{historyData.supplier.address}</div>
              </div>
              <button type="button" onClick={() => setHistoryData(null)} className="text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
              <div className="rounded-xl bg-[#FBF7F0] p-3"><span className="text-slate-600 block">Batches</span><strong className="text-lg">{historyData.summary.totalBatches}</strong></div>
              <div className="rounded-xl bg-[#FBF7F0] p-3"><span className="text-slate-600 block">Total Purchase</span><strong className="text-base">{formatINR(historyData.summary.totalPurchaseValue)}</strong></div>
              <div className="rounded-xl bg-emerald-50 p-3"><span className="text-emerald-800 block">Paid</span><strong className="text-base text-emerald-800">{formatINR(historyData.summary.totalPaid)}</strong></div>
              <div className="rounded-xl bg-[#FFEAE3] p-3"><span className="text-[#B8300E] block">Balance Due</span><strong className="text-base text-[#F04E23]">{formatINR(historyData.summary.totalBalanceDue)}</strong></div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#141926]">Brand Breakdown</h4>
              <div className="flex flex-wrap gap-2">
                {historyData.brandBreakdown.map((bb) => (
                  <div key={bb.brandName} className="rounded-xl border border-[#E8DFCF] bg-[#FFF4E6]/60 px-3 py-2 text-xs">
                    <strong>{bb.brandName}</strong> · {bb.totalQty} units · {formatINR(bb.totalValue)}
                  </div>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#E8DFCF]">
              <table className="w-full min-w-[560px] text-xs">
                <thead className="bg-[#141926] text-[#FBF7F0]">
                  <tr>
                    <th className="px-3 py-2 text-left">Date</th>
                    <th className="px-3 py-2 text-left">Medicine &amp; Batch</th>
                    <th className="px-3 py-2 text-center">Qty</th>
                    <th className="px-3 py-2 text-right">Total Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8DFCF]/70">
                  {historyData.batches.map((b) => (
                    <tr key={b.id}>
                      <td className="px-3 py-2">{b.date}</td>
                      <td className="px-3 py-2"><strong>{b.brandName}</strong> <span className="font-mono text-[10px] text-slate-600">({b.batchNumber})</span></td>
                      <td className="px-3 py-2 text-center font-bold">{b.quantity}</td>
                      <td className="px-3 py-2 text-right font-bold">{formatINR(b.totalValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* New Supplier Bill Modal */}
      {showBillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/65 p-4 backdrop-blur-xs">
          <form onSubmit={submitBill} className="w-full max-w-md rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">Create Supplier Bill</h3>
              <button type="button" onClick={() => setShowBillModal(false)} className="text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <select required value={billForm.supplierId} onChange={(e) => setBillForm({ ...billForm, supplierId: e.target.value })} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs">
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.companyName}</option>)}
            </select>
            <input placeholder="Invoice No. (auto if blank)" value={billForm.invoiceNo} onChange={(e) => setBillForm({ ...billForm, invoiceNo: e.target.value })} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            <textarea required rows={2} placeholder="Items summary *" value={billForm.itemsSummary} onChange={(e) => setBillForm({ ...billForm, itemsSummary: e.target.value })} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] p-2.5 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={billForm.billDate} onChange={(e) => setBillForm({ ...billForm, billDate: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
              <input type="date" value={billForm.dueDate} onChange={(e) => setBillForm({ ...billForm, dueDate: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            </div>
            <input required type="number" step="0.01" min={1} placeholder="Subtotal (₹) *" value={billForm.subtotal} onChange={(e) => setBillForm({ ...billForm, subtotal: e.target.value })} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={billForm.applyGst} onChange={(e) => setBillForm({ ...billForm, applyGst: e.target.checked })} className="accent-[#F04E23]" />
              Add 5% GST ({billForm.subtotal && billForm.applyGst ? formatINR(Number(billForm.subtotal) * 1.05) : formatINR(Number(billForm.subtotal || 0))} total)
            </label>
            <button type="submit" className="w-full rounded-xl bg-[#C4320F] py-2.5 text-xs font-bold text-white hover:bg-[#A3280B] cursor-pointer">Save Invoice</button>
          </form>
        </div>
      )}

      {/* Record Supplier Payment Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C101A]/65 p-4 backdrop-blur-xs">
          <form onSubmit={submitPayment} className="w-full max-w-md rounded-3xl border border-[#E8DFCF] bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#141926]">Record Payment — {paymentModal.invoiceNo}</h3>
              <button type="button" onClick={() => setPaymentModal(null)} className="text-slate-600 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="rounded-xl bg-[#FFF4E6] p-3 text-xs">
              Balance Due: <strong className="text-[#F04E23]">{formatINR(paymentModal.balanceDue)}</strong> of {formatINR(paymentModal.totalAmount)}
            </div>
            <input required type="number" step="0.01" min={0.01} max={paymentModal.balanceDue} placeholder="Payment Amount (₹) *" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs">
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CASH">Cash</option>
                <option value="CHEQUE">Cheque</option>
              </select>
              <input type="date" value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className="rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            </div>
            <input placeholder="Transaction Ref / Note" value={payForm.referenceNote} onChange={(e) => setPayForm({ ...payForm, referenceNote: e.target.value })} className="w-full rounded-xl border border-[#E8DFCF] bg-[#FBF7F0] px-3 py-2 text-xs" />
            <button type="submit" className="w-full rounded-xl bg-emerald-700 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer">Save Payment</button>
          </form>
        </div>
      )}
    </div>
  );
}

<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Medicine;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\SupplierBill;
use App\Models\SupplierPayment;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PharmacyController extends Controller
{
    private function authorizeStaff(Request $request): ?array
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) {
            return null;
        }
        if (!in_array($session['role'], ['DOCTOR', 'RECEPTIONIST', 'NURSE'], true)) {
            return ['forbidden' => true];
        }
        return $session;
    }

    private function daysUntil(string $dateStr): int
    {
        $today = strtotime(ClinicService::today());
        $target = strtotime($dateStr);
        return (int) round(($target - $today) / 86400);
    }

    private function formatMedicine(Medicine $m, $suppliers): array
    {
        $daysLeft = $this->daysUntil((string) $m->expiry_date);
        $sup = $m->supplier_id ? $suppliers->get($m->supplier_id) : null;
        $stockStatus = $m->stock_qty <= 0
            ? 'OUT_OF_STOCK'
            : ($m->stock_qty <= $m->reorder_level ? 'LOW_STOCK' : 'IN_STOCK');
        $expiryStatus = $daysLeft < 0
            ? 'EXPIRED'
            : ($daysLeft <= 30 ? 'EXPIRING_30' : ($daysLeft <= 60 ? 'EXPIRING_60' : 'OK'));

        return [
            'id' => $m->id,
            'sku' => $m->sku,
            'brandName' => $m->brand_name,
            'genericName' => $m->generic_name,
            'category' => $m->category,
            'strength' => $m->strength ?? '',
            'batchNumber' => $m->batch_number,
            'manufacturer' => $m->manufacturer ?? '',
            'supplierId' => $m->supplier_id,
            'supplierName' => $sup?->company_name ?? '',
            'supplierPhone' => $sup?->phone ?? '',
            'purchasePrice' => (float) $m->purchase_price,
            'mrp' => (float) $m->mrp,
            'gstApplicable' => (bool) $m->gst_applicable,
            'reorderLevel' => (int) $m->reorder_level,
            'stockQty' => (int) $m->stock_qty,
            'unit' => $m->unit ?? 'Strips',
            'expiryDate' => (string) $m->expiry_date,
            'daysLeft' => $daysLeft,
            'stockStatus' => $stockStatus,
            'expiryStatus' => $expiryStatus,
        ];
    }

    public function overview(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $meds = Medicine::all();
        $expired = 0;
        $expiring30 = 0;
        $expiring60 = 0;
        $lowStock = 0;
        $outOfStock = 0;
        $inventoryValue = 0;

        foreach ($meds as $m) {
            $days = $this->daysUntil((string) $m->expiry_date);
            if ($days < 0) $expired++;
            elseif ($days <= 30) $expiring30++;
            elseif ($days <= 60) $expiring60++;

            if ($m->stock_qty <= 0) $outOfStock++;
            elseif ($m->stock_qty <= $m->reorder_level) $lowStock++;

            $inventoryValue += ((float) $m->purchase_price) * ((int) $m->stock_qty);
        }

        $totalDue = (float) SupplierBill::sum('balance_due');
        $totalPaid = (float) SupplierBill::sum('paid_amount');
        $pendingBills = SupplierBill::where('status', '!=', 'PAID')->count();

        return response()->json([
            'totalMedicines' => $meds->count(),
            'totalSuppliers' => Supplier::count(),
            'lowStockCount' => $lowStock,
            'outOfStockCount' => $outOfStock,
            'expiredCount' => $expired,
            'expiring30Count' => $expiring30,
            'expiring60Count' => $expiring60,
            'totalAlertCount' => $expired + $expiring30 + $expiring60,
            'inventoryValue' => round($inventoryValue, 2),
            'totalSupplierDue' => round($totalDue, 2),
            'totalSupplierPaid' => round($totalPaid, 2),
            'pendingBillsCount' => $pendingBills,
        ]);
    }

    public function medicines(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $suppliers = Supplier::all()->keyBy('id');
        $q = strtolower(trim((string) $request->query('q', '')));
        $cat = trim((string) $request->query('category', ''));
        $stockFilter = strtoupper(trim((string) $request->query('stock', '')));
        $expiryFilter = strtoupper(trim((string) $request->query('expiry', '')));

        $list = Medicine::query()
            ->orderBy('brand_name')
            ->get()
            ->map(fn ($m) => $this->formatMedicine($m, $suppliers))
            ->filter(function ($m) use ($q, $cat, $stockFilter, $expiryFilter) {
                if ($q !== '') {
                    $hay = strtolower("{$m['brandName']} {$m['genericName']} {$m['sku']} {$m['batchNumber']} {$m['manufacturer']} {$m['supplierName']}");
                    if (!str_contains($hay, $q)) return false;
                }
                if ($cat !== '' && $cat !== 'ALL' && strcasecmp($m['category'], $cat) !== 0) return false;
                if ($stockFilter === 'LOW' && $m['stockStatus'] !== 'LOW_STOCK') return false;
                if ($stockFilter === 'OUT' && $m['stockStatus'] !== 'OUT_OF_STOCK') return false;
                if ($stockFilter === 'LOW_OR_OUT' && $m['stockStatus'] === 'IN_STOCK') return false;
                if ($expiryFilter === 'EXPIRED' && $m['expiryStatus'] !== 'EXPIRED') return false;
                if ($expiryFilter === '30' && !in_array($m['expiryStatus'], ['EXPIRED', 'EXPIRING_30'], true)) return false;
                if ($expiryFilter === '60' && $m['expiryStatus'] === 'OK') return false;
                return true;
            })
            ->values();

        return response()->json(['medicines' => $list]);
    }

    public function storeMedicine(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $brand = trim((string) $request->input('brandName', ''));
        $generic = trim((string) $request->input('genericName', ''));
        $batch = trim((string) $request->input('batchNumber', ''));
        $expiry = trim((string) $request->input('expiryDate', ''));

        if ($brand === '' || $generic === '' || $batch === '' || $expiry === '') {
            return response()->json(['error' => 'Brand name, generic salt, batch number, and expiry date are required.'], 400);
        }

        $sku = strtoupper(trim((string) $request->input('sku', ''))) ?: 'MED-' . random_int(1000, 9999);
        while (Medicine::where('sku', $sku)->exists()) {
            $sku = 'MED-' . random_int(1000, 9999);
        }

        $initialStock = max(0, (int) $request->input('stockQty', 0));
        $purchasePrice = max(0, (float) $request->input('purchasePrice', 0));
        $supplierId = $request->input('supplierId') ?: null;

        $med = Medicine::create([
            'id' => (string) Str::uuid(),
            'sku' => $sku,
            'brand_name' => $brand,
            'generic_name' => $generic,
            'category' => trim((string) $request->input('category', 'Tablets')) ?: 'Tablets',
            'strength' => trim((string) $request->input('strength', '')),
            'batch_number' => $batch,
            'manufacturer' => trim((string) $request->input('manufacturer', '')),
            'supplier_id' => $supplierId,
            'purchase_price' => $purchasePrice,
            'mrp' => max(0, (float) $request->input('mrp', $purchasePrice)),
            'gst_applicable' => $request->has('gstApplicable') ? $request->boolean('gstApplicable') : true,
            'reorder_level' => max(1, (int) $request->input('reorderLevel', 20)),
            'stock_qty' => $initialStock,
            'unit' => trim((string) $request->input('unit', 'Strips')) ?: 'Strips',
            'expiry_date' => $expiry,
        ]);

        if ($initialStock > 0) {
            StockMovement::create([
                'id' => (string) Str::uuid(),
                'medicine_id' => $med->id,
                'supplier_id' => $supplierId,
                'movement_type' => 'STOCK_IN',
                'quantity' => $initialStock,
                'previous_stock' => 0,
                'new_stock' => $initialStock,
                'unit_price' => $purchasePrice,
                'reference_no' => 'INIT-' . $batch,
                'notes' => 'Opening stock added on catalog creation',
                'performed_by' => $auth['name'] ?? $auth['username'],
            ]);
        }

        $suppliers = Supplier::all()->keyBy('id');
        return response()->json(['medicine' => $this->formatMedicine($med, $suppliers)], 201);
    }

    public function updateMedicine(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $med = Medicine::find($id);
        if (!$med) return response()->json(['error' => 'Medicine not found.'], 404);

        $map = [
            'brandName' => 'brand_name',
            'genericName' => 'generic_name',
            'category' => 'category',
            'strength' => 'strength',
            'batchNumber' => 'batch_number',
            'manufacturer' => 'manufacturer',
            'supplierId' => 'supplier_id',
            'purchasePrice' => 'purchase_price',
            'mrp' => 'mrp',
            'reorderLevel' => 'reorder_level',
            'unit' => 'unit',
            'expiryDate' => 'expiry_date',
        ];
        foreach ($map as $in => $col) {
            if ($request->has($in)) {
                $val = $request->input($in);
                $med->{$col} = $col === 'supplier_id' ? ($val ?: null) : $val;
            }
        }
        if ($request->has('gstApplicable')) {
            $med->gst_applicable = $request->boolean('gstApplicable');
        }
        $med->save();

        $suppliers = Supplier::all()->keyBy('id');
        return response()->json(['medicine' => $this->formatMedicine($med, $suppliers)]);
    }

    public function stockIn(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $med = Medicine::find($id);
        if (!$med) return response()->json(['error' => 'Medicine not found.'], 404);

        $qty = (int) $request->input('quantity', 0);
        if ($qty <= 0) return response()->json(['error' => 'Quantity must be greater than 0.'], 400);

        $unitPrice = (float) ($request->input('unitPrice') ?? $med->purchase_price);
        $supplierId = $request->input('supplierId') ?: $med->supplier_id;
        $batch = trim((string) $request->input('batchNumber', ''));
        $expiry = trim((string) $request->input('expiryDate', ''));
        $refNo = trim((string) $request->input('referenceNo', '')) ?: ('PO-' . date('Ymd') . '-' . random_int(100, 999));
        $notes = trim((string) $request->input('notes', 'Supplier shipment received'));

        $prev = (int) $med->stock_qty;
        $next = $prev + $qty;

        $med->stock_qty = $next;
        if ($supplierId) $med->supplier_id = $supplierId;
        if ($batch !== '') $med->batch_number = $batch;
        if ($expiry !== '') $med->expiry_date = $expiry;
        if ($unitPrice > 0) $med->purchase_price = $unitPrice;
        $med->save();

        $movement = StockMovement::create([
            'id' => (string) Str::uuid(),
            'medicine_id' => $med->id,
            'supplier_id' => $supplierId,
            'movement_type' => 'STOCK_IN',
            'quantity' => $qty,
            'previous_stock' => $prev,
            'new_stock' => $next,
            'unit_price' => $unitPrice,
            'reference_no' => $refNo,
            'notes' => $notes,
            'performed_by' => $auth['name'] ?? $auth['username'],
        ]);

        $createdBill = null;
        if ($request->boolean('createBill', false) && $supplierId) {
            $subtotal = round($unitPrice * $qty, 2);
            $gst = $med->gst_applicable ? round($subtotal * 0.05, 2) : 0;
            $total = round($subtotal + $gst, 2);
            $invNo = $refNo;
            while (SupplierBill::where('invoice_no', $invNo)->exists()) {
                $invNo = 'INV-' . date('Ymd') . '-' . random_int(1000, 9999);
            }
            $createdBill = SupplierBill::create([
                'id' => (string) Str::uuid(),
                'invoice_no' => $invNo,
                'supplier_id' => $supplierId,
                'items_summary' => "{$med->brand_name} ({$med->strength}) × {$qty} {$med->unit} — Batch {$med->batch_number}",
                'bill_date' => ClinicService::today(),
                'due_date' => date('Y-m-d', strtotime('+15 days')),
                'subtotal' => $subtotal,
                'gst_amount' => $gst,
                'total_amount' => $total,
                'paid_amount' => 0,
                'balance_due' => $total,
                'payment_mode' => 'NONE',
                'status' => 'PENDING',
                'notes' => $notes,
            ]);
        }

        $suppliers = Supplier::all()->keyBy('id');
        return response()->json([
            'ok' => true,
            'medicine' => $this->formatMedicine($med, $suppliers),
            'movement' => $movement,
            'bill' => $createdBill,
        ]);
    }

    public function stockOut(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $med = Medicine::find($id);
        if (!$med) return response()->json(['error' => 'Medicine not found.'], 404);

        $qty = (int) $request->input('quantity', 0);
        if ($qty <= 0) return response()->json(['error' => 'Quantity must be greater than 0.'], 400);
        if ($qty > (int) $med->stock_qty) {
            return response()->json([
                'error' => "Insufficient stock. Available: {$med->stock_qty} {$med->unit}, requested: {$qty}.",
            ], 400);
        }

        $prev = (int) $med->stock_qty;
        $next = $prev - $qty;
        $med->stock_qty = $next;
        $med->save();

        $movement = StockMovement::create([
            'id' => (string) Str::uuid(),
            'medicine_id' => $med->id,
            'supplier_id' => $med->supplier_id,
            'movement_type' => 'STOCK_OUT',
            'quantity' => $qty,
            'previous_stock' => $prev,
            'new_stock' => $next,
            'unit_price' => (float) $med->mrp,
            'reference_no' => trim((string) $request->input('referenceNo', '')) ?: ('DISP-' . date('Ymd') . '-' . random_int(100, 999)),
            'notes' => trim((string) $request->input('notes', 'Dispensed to patient')),
            'performed_by' => $auth['name'] ?? $auth['username'],
        ]);

        $suppliers = Supplier::all()->keyBy('id');
        return response()->json([
            'ok' => true,
            'medicine' => $this->formatMedicine($med, $suppliers),
            'movement' => $movement,
        ]);
    }

    public function movements(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $meds = Medicine::all()->keyBy('id');
        $sups = Supplier::all()->keyBy('id');

        $list = StockMovement::query()
            ->orderByDesc('created_at')
            ->limit(150)
            ->get()
            ->map(function ($mv) use ($meds, $sups) {
                $m = $meds->get($mv->medicine_id);
                $s = $mv->supplier_id ? $sups->get($mv->supplier_id) : null;
                return [
                    'id' => $mv->id,
                    'medicineId' => $mv->medicine_id,
                    'brandName' => $m?->brand_name ?? 'Deleted',
                    'genericName' => $m?->generic_name ?? '',
                    'batchNumber' => $m?->batch_number ?? '',
                    'supplierName' => $s?->company_name ?? '—',
                    'movementType' => $mv->movement_type,
                    'quantity' => (int) $mv->quantity,
                    'previousStock' => (int) $mv->previous_stock,
                    'newStock' => (int) $mv->new_stock,
                    'unitPrice' => (float) $mv->unit_price,
                    'referenceNo' => $mv->reference_no ?? '',
                    'notes' => $mv->notes ?? '',
                    'performedBy' => $mv->performed_by ?? '',
                    'createdAt' => optional($mv->created_at)->toIso8601String(),
                ];
            })->values();

        return response()->json(['movements' => $list]);
    }

    public function expiryAlerts(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $suppliers = Supplier::all()->keyBy('id');
        $all = Medicine::all()->map(fn ($m) => $this->formatMedicine($m, $suppliers));

        $expired = $all->where('expiryStatus', 'EXPIRED')->sortBy('daysLeft')->values();
        $exp30 = $all->where('expiryStatus', 'EXPIRING_30')->sortBy('daysLeft')->values();
        $exp60 = $all->where('expiryStatus', 'EXPIRING_60')->sortBy('daysLeft')->values();

        return response()->json([
            'expired' => $expired,
            'expiring30' => $exp30,
            'expiring60' => $exp60,
            'counts' => [
                'expired' => $expired->count(),
                'expiring30' => $exp30->count(),
                'expiring60' => $exp60->count(),
                'total' => $expired->count() + $exp30->count() + $exp60->count(),
            ],
        ]);
    }

    public function suppliers(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $billStats = DB::table('supplier_bills')
            ->selectRaw('supplier_id, COUNT(*) as bill_count, SUM(total_amount) as total_billed, SUM(paid_amount) as total_paid, SUM(balance_due) as total_due')
            ->groupBy('supplier_id')
            ->get()
            ->keyBy('supplier_id');

        $medCounts = DB::table('medicines')
            ->selectRaw('supplier_id, COUNT(*) as cnt')
            ->whereNotNull('supplier_id')
            ->groupBy('supplier_id')
            ->pluck('cnt', 'supplier_id');

        $list = Supplier::query()->orderBy('company_name')->get()->map(function ($s) use ($billStats, $medCounts) {
            $st = $billStats->get($s->id);
            return [
                'id' => $s->id,
                'supplierCode' => $s->supplier_code,
                'companyName' => $s->company_name,
                'contactPerson' => $s->contact_person ?? '',
                'phone' => $s->phone,
                'email' => $s->email ?? '',
                'address' => $s->address ?? '',
                'gstin' => $s->gstin ?? '',
                'drugLicenseNo' => $s->drug_license_no ?? '',
                'suppliedBrands' => ClinicService::parseStringArray($s->supplied_brands),
                'status' => $s->status,
                'medicineCount' => (int) ($medCounts[$s->id] ?? 0),
                'billCount' => (int) ($st->bill_count ?? 0),
                'totalBilled' => round((float) ($st->total_billed ?? 0), 2),
                'totalPaid' => round((float) ($st->total_paid ?? 0), 2),
                'totalDue' => round((float) ($st->total_due ?? 0), 2),
            ];
        })->values();

        return response()->json(['suppliers' => $list]);
    }

    public function storeSupplier(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $company = trim((string) $request->input('companyName', ''));
        $phone = ClinicService::normalizePhone((string) $request->input('phone', ''));
        if ($company === '' || strlen($phone) < 7) {
            return response()->json(['error' => 'Company name and valid phone number are required.'], 400);
        }

        $code = strtoupper(trim((string) $request->input('supplierCode', ''))) ?: sprintf('SUP-%03d', Supplier::count() + 1);
        while (Supplier::where('supplier_code', $code)->exists()) {
            $code = 'SUP-' . random_int(100, 999);
        }

        $brands = ClinicService::parseStringArray($request->input('suppliedBrands', []));
        $sup = Supplier::create([
            'id' => (string) Str::uuid(),
            'supplier_code' => $code,
            'company_name' => $company,
            'contact_person' => trim((string) $request->input('contactPerson', '')),
            'phone' => $phone,
            'email' => trim((string) $request->input('email', '')),
            'address' => trim((string) $request->input('address', '')),
            'gstin' => strtoupper(trim((string) $request->input('gstin', ''))),
            'drug_license_no' => strtoupper(trim((string) $request->input('drugLicenseNo', ''))),
            'supplied_brands' => json_encode($brands),
            'status' => in_array(strtoupper((string) $request->input('status', 'ACTIVE')), ['ACTIVE', 'INACTIVE'], true)
                ? strtoupper((string) $request->input('status', 'ACTIVE'))
                : 'ACTIVE',
        ]);

        return response()->json(['supplier' => $sup], 201);
    }

    public function updateSupplier(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $sup = Supplier::find($id);
        if (!$sup) return response()->json(['error' => 'Supplier not found.'], 404);

        $map = [
            'companyName' => 'company_name',
            'contactPerson' => 'contact_person',
            'phone' => 'phone',
            'email' => 'email',
            'address' => 'address',
            'gstin' => 'gstin',
            'drugLicenseNo' => 'drug_license_no',
            'status' => 'status',
        ];
        foreach ($map as $in => $col) {
            if ($request->has($in)) {
                $sup->{$col} = (string) $request->input($in);
            }
        }
        if ($request->has('suppliedBrands')) {
            $sup->supplied_brands = json_encode(ClinicService::parseStringArray($request->input('suppliedBrands')));
        }
        $sup->save();

        return response()->json(['supplier' => $sup]);
    }

    public function supplierHistory(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $sup = Supplier::find($id);
        if (!$sup) return response()->json(['error' => 'Supplier not found.'], 404);

        $meds = Medicine::where('supplier_id', $id)->get()->keyBy('id');
        $movements = StockMovement::where('supplier_id', $id)
            ->where('movement_type', 'STOCK_IN')
            ->orderByDesc('created_at')
            ->get()
            ->map(function ($mv) use ($meds) {
                $m = $meds->get($mv->medicine_id) ?: Medicine::find($mv->medicine_id);
                return [
                    'id' => $mv->id,
                    'brandName' => $m?->brand_name ?? 'Unknown',
                    'genericName' => $m?->generic_name ?? '',
                    'manufacturer' => $m?->manufacturer ?? '',
                    'batchNumber' => $m?->batch_number ?? '',
                    'quantity' => (int) $mv->quantity,
                    'unitPrice' => (float) $mv->unit_price,
                    'totalValue' => round(((int) $mv->quantity) * ((float) $mv->unit_price), 2),
                    'referenceNo' => $mv->reference_no ?? '',
                    'notes' => $mv->notes ?? '',
                    'date' => optional($mv->created_at)->format('Y-m-d'),
                ];
            })->values();

        $bills = SupplierBill::where('supplier_id', $id)->orderByDesc('bill_date')->get();
        $payments = SupplierPayment::where('supplier_id', $id)->orderByDesc('payment_date')->get();

        // Brand breakdown
        $brandMap = [];
        foreach ($movements as $mv) {
            $b = $mv['brandName'];
            if (!isset($brandMap[$b])) {
                $brandMap[$b] = ['brandName' => $b, 'totalQty' => 0, 'totalValue' => 0, 'batches' => 0];
            }
            $brandMap[$b]['totalQty'] += $mv['quantity'];
            $brandMap[$b]['totalValue'] = round($brandMap[$b]['totalValue'] + $mv['totalValue'], 2);
            $brandMap[$b]['batches']++;
        }

        return response()->json([
            'supplier' => [
                'id' => $sup->id,
                'supplierCode' => $sup->supplier_code,
                'companyName' => $sup->company_name,
                'contactPerson' => $sup->contact_person ?? '',
                'phone' => $sup->phone,
                'email' => $sup->email ?? '',
                'address' => $sup->address ?? '',
                'gstin' => $sup->gstin ?? '',
                'drugLicenseNo' => $sup->drug_license_no ?? '',
                'suppliedBrands' => ClinicService::parseStringArray($sup->supplied_brands),
                'status' => $sup->status,
            ],
            'batches' => $movements,
            'brandBreakdown' => array_values($brandMap),
            'bills' => $bills->map(fn ($b) => $this->formatBill($b, collect([$sup->id => $sup]), $payments->where('bill_id', $b->id)->values()))->values(),
            'summary' => [
                'totalPurchaseValue' => round((float) $bills->sum('total_amount'), 2),
                'totalPaid' => round((float) $bills->sum('paid_amount'), 2),
                'totalBalanceDue' => round((float) $bills->sum('balance_due'), 2),
                'totalBatches' => $movements->count(),
            ],
        ]);
    }

    private function formatBill(SupplierBill $b, $suppliers, $payments): array
    {
        $sup = $suppliers->get($b->supplier_id);
        return [
            'id' => $b->id,
            'invoiceNo' => $b->invoice_no,
            'supplierId' => $b->supplier_id,
            'supplierName' => $sup?->company_name ?? 'Unknown',
            'supplierPhone' => $sup?->phone ?? '',
            'supplierGstin' => $sup?->gstin ?? '',
            'itemsSummary' => $b->items_summary ?? '',
            'billDate' => (string) $b->bill_date,
            'dueDate' => (string) ($b->due_date ?? ''),
            'subtotal' => (float) $b->subtotal,
            'gstAmount' => (float) $b->gst_amount,
            'totalAmount' => (float) $b->total_amount,
            'paidAmount' => (float) $b->paid_amount,
            'balanceDue' => (float) $b->balance_due,
            'paymentMode' => $b->payment_mode,
            'status' => $b->status,
            'notes' => $b->notes ?? '',
            'payments' => $payments->map(fn ($p) => [
                'id' => $p->id,
                'amount' => (float) $p->amount,
                'paymentMode' => $p->payment_mode,
                'paymentDate' => (string) $p->payment_date,
                'referenceNote' => $p->reference_note ?? '',
                'recordedBy' => $p->recorded_by ?? '',
            ])->values(),
        ];
    }

    public function bills(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $suppliers = Supplier::all()->keyBy('id');
        $allPayments = SupplierPayment::orderByDesc('payment_date')->orderByDesc('created_at')->get();
        $status = strtoupper(trim((string) $request->query('status', '')));

        $q = SupplierBill::query()->orderByDesc('bill_date')->orderByDesc('created_at');
        if (in_array($status, ['PAID', 'PARTIAL', 'PENDING'], true)) {
            $q->where('status', $status);
        }

        $bills = $q->get()->map(fn ($b) => $this->formatBill($b, $suppliers, $allPayments->where('bill_id', $b->id)->values()))->values();

        return response()->json([
            'bills' => $bills,
            'summary' => [
                'totalBilled' => round((float) SupplierBill::sum('total_amount'), 2),
                'totalPaid' => round((float) SupplierBill::sum('paid_amount'), 2),
                'totalDue' => round((float) SupplierBill::sum('balance_due'), 2),
                'counts' => [
                    'ALL' => SupplierBill::count(),
                    'PAID' => SupplierBill::where('status', 'PAID')->count(),
                    'PARTIAL' => SupplierBill::where('status', 'PARTIAL')->count(),
                    'PENDING' => SupplierBill::where('status', 'PENDING')->count(),
                ],
            ],
        ]);
    }

    public function storeBill(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $supplierId = (string) $request->input('supplierId', '');
        if (!$supplierId || !Supplier::where('id', $supplierId)->exists()) {
            return response()->json(['error' => 'Valid supplier is required.'], 400);
        }

        $subtotal = max(0, (float) $request->input('subtotal', 0));
        if ($subtotal <= 0) return response()->json(['error' => 'Subtotal must be greater than 0.'], 400);

        $applyGst = $request->has('applyGst') ? $request->boolean('applyGst') : true;
        $gst = $applyGst ? round($subtotal * 0.05, 2) : 0;
        $total = round($subtotal + $gst, 2);

        $invNo = strtoupper(trim((string) $request->input('invoiceNo', ''))) ?: ('INV-' . date('Ymd') . '-' . random_int(100, 999));
        while (SupplierBill::where('invoice_no', $invNo)->exists()) {
            $invNo = 'INV-' . date('Ymd') . '-' . random_int(1000, 9999);
        }

        $bill = SupplierBill::create([
            'id' => (string) Str::uuid(),
            'invoice_no' => $invNo,
            'supplier_id' => $supplierId,
            'items_summary' => trim((string) $request->input('itemsSummary', '')),
            'bill_date' => trim((string) $request->input('billDate', '')) ?: ClinicService::today(),
            'due_date' => trim((string) $request->input('dueDate', '')) ?: date('Y-m-d', strtotime('+15 days')),
            'subtotal' => $subtotal,
            'gst_amount' => $gst,
            'total_amount' => $total,
            'paid_amount' => 0,
            'balance_due' => $total,
            'payment_mode' => 'NONE',
            'status' => 'PENDING',
            'notes' => trim((string) $request->input('notes', '')),
        ]);

        return response()->json(['bill' => $bill], 201);
    }

    public function recordPayment(Request $request, string $id)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $bill = SupplierBill::find($id);
        if (!$bill) return response()->json(['error' => 'Supplier bill not found.'], 404);

        $amount = round((float) $request->input('amount', 0), 2);
        if ($amount <= 0) return response()->json(['error' => 'Payment amount must be greater than 0.'], 400);
        if ($amount > ((float) $bill->balance_due + 0.01)) {
            return response()->json(['error' => "Amount exceeds balance due (₹{$bill->balance_due})."], 400);
        }

        $mode = strtoupper(trim((string) $request->input('paymentMode', 'UPI')));
        if (!in_array($mode, ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'], true)) {
            $mode = 'UPI';
        }
        $payDate = trim((string) $request->input('paymentDate', '')) ?: ClinicService::today();
        $refNote = trim((string) $request->input('referenceNote', ''));

        $payment = SupplierPayment::create([
            'id' => (string) Str::uuid(),
            'bill_id' => $bill->id,
            'supplier_id' => $bill->supplier_id,
            'amount' => $amount,
            'payment_mode' => $mode,
            'payment_date' => $payDate,
            'reference_note' => $refNote,
            'recorded_by' => $auth['name'] ?? $auth['username'],
        ]);

        $newPaid = round(((float) $bill->paid_amount) + $amount, 2);
        $newBalance = max(0, round(((float) $bill->total_amount) - $newPaid, 2));
        $bill->paid_amount = $newPaid;
        $bill->balance_due = $newBalance;
        $bill->payment_mode = $mode;
        $bill->status = $newBalance <= 0.01 ? 'PAID' : 'PARTIAL';
        $bill->save();

        $suppliers = Supplier::all()->keyBy('id');
        $payments = SupplierPayment::where('bill_id', $bill->id)->orderByDesc('payment_date')->get();

        return response()->json([
            'ok' => true,
            'payment' => $payment,
            'bill' => $this->formatBill($bill, $suppliers, $payments),
        ]);
    }
}

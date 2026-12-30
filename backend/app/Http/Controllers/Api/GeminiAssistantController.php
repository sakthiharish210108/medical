<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Medicine;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\SupplierBill;
use App\Services\ClinicService;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeminiAssistantController extends Controller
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

    public function status(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $key = trim((string) config('services.gemini.key', ''));
        $model = (string) config('services.gemini.model', 'gemini-3.5-flash-lite');

        return response()->json([
            'configured' => $key !== '',
            'model' => $model,
            'envVar' => 'GEMINI_API_KEY',
            'envFile' => 'medical/backend/.env',
        ]);
    }

    public function chat(Request $request)
    {
        $auth = $this->authorizeStaff($request);
        if (!$auth) return response()->json(['error' => 'Unauthorized.'], 401);
        if (!empty($auth['forbidden'])) return response()->json(['error' => 'Forbidden.'], 403);

        $message = trim((string) $request->input('message', ''));
        if ($message === '') {
            return response()->json(['error' => 'Please enter a message or question.'], 400);
        }

        $apiKey = trim((string) config('services.gemini.key', ''));
        $model = trim((string) config('services.gemini.model', 'gemini-3.5-flash-lite')) ?: 'gemini-3.5-flash-lite';

        // If GEMINI_API_KEY is not configured yet, return a clear configuration message
        // plus live local DB tool results so the user immediately sees accurate structured data.
        if ($apiKey === '') {
            $fallbackTools = $this->runHeuristicTool($message);
            return response()->json([
                'configured' => false,
                'envVar' => 'GEMINI_API_KEY',
                'model' => $model,
                'reply' => 'Gemini API key is not configured yet. Add GEMINI_API_KEY=your_key in medical/backend/.env and restart the Laravel server to enable full Gemini AI responses.' .
                    (!empty($fallbackTools) ? ' Below is the live preview fetched directly from your medicine database:' : ''),
                'toolResults' => $fallbackTools,
            ]);
        }

        $history = is_array($request->input('history')) ? $request->input('history') : [];
        $contents = [];
        foreach (array_slice($history, -8) as $h) {
            if (!is_array($h)) continue;
            $role = ($h['role'] ?? '') === 'model' ? 'model' : 'user';
            $text = trim((string) ($h['text'] ?? ''));
            if ($text !== '') {
                $contents[] = [
                    'role' => $role,
                    'parts' => [['text' => $text]],
                ];
            }
        }
        $contents[] = [
            'role' => 'user',
            'parts' => [['text' => $message]],
        ];

        $tools = [[
            'functionDeclarations' => [
                [
                    'name' => 'getLowStockMedicines',
                    'description' => 'Returns all medicines from the pharmacy database where current stock quantity is at or below the minimum reorder threshold, including out-of-stock items.',
                    'parameters' => [
                        'type' => 'OBJECT',
                        'properties' => (object) [],
                    ],
                ],
                [
                    'name' => 'getExpiringMedicines',
                    'description' => 'Returns all medicines that are already expired or expiring soon (within 60 days), along with batch number, remaining stock, supplier, and days remaining.',
                    'parameters' => [
                        'type' => 'OBJECT',
                        'properties' => (object) [],
                    ],
                ],
                [
                    'name' => 'searchMedicine',
                    'description' => 'Searches the pharmacy inventory by brand name, generic/salt name, SKU, batch number, manufacturer, or supplier name and returns stock count, prices, batch, and expiry details.',
                    'parameters' => [
                        'type' => 'OBJECT',
                        'properties' => [
                            'query' => [
                                'type' => 'STRING',
                                'description' => 'Medicine name, generic salt (e.g. Paracetamol), brand (e.g. Dolo 650), SKU, or batch number to search for.',
                            ],
                        ],
                        'required' => ['query'],
                    ],
                ],
                [
                    'name' => 'getStockSummary',
                    'description' => 'Returns an overview summary of pharmacy inventory including total medicines, low stock count, out of stock count, expiry alert counts, recent stock movements, and pending supplier bills.',
                    'parameters' => [
                        'type' => 'OBJECT',
                        'properties' => (object) [],
                    ],
                ],
            ],
        ]];

        $systemInstruction = [
            'parts' => [[
                'text' => 'You are AuraCare Gemini AI, a concise and accurate pharmacy & medical inventory assistant embedded inside the AuraCare AI Clinic system (India, INR ₹, 5% GST on medicines, 0% GST on doctor fees). ' .
                    'Always call the provided tools to fetch real-time data from the MySQL medicine database before answering questions about stock levels, low stock, expiring/expired batches, specific medicines, recent stock movements, or pending supplier bills. ' .
                    'Keep text responses short, friendly, and clear (2–4 sentences), because the UI already renders structured mini-cards and tables for the tool results. Never invent stock numbers.',
            ]],
        ];

        $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";
        $toolResults = [];
        $finalReply = '';

        try {
            // Up to 4 function-calling round-trips
            for ($step = 0; $step < 4; $step++) {
                $response = Http::timeout(25)->post($endpoint, [
                    'systemInstruction' => $systemInstruction,
                    'contents' => $contents,
                    'tools' => $tools,
                    'generationConfig' => [
                        'temperature' => 0.2,
                        'maxOutputTokens' => 700,
                    ],
                ]);

                if (!$response->successful()) {
                    $status = $response->status();
                    $errBody = $response->json();
                    $apiMsg = $errBody['error']['message'] ?? "Gemini API returned HTTP {$status}.";
                    Log::warning('Gemini assistant request failed', [
                        'status' => $status,
                        'model' => $model,
                        'error' => $apiMsg,
                    ]);
                    return response()->json([
                        'configured' => true,
                        'error' => "Gemini API Error (HTTP {$status}): {$apiMsg}",
                        'toolResults' => $toolResults,
                    ], $status >= 400 && $status < 600 ? $status : 502);
                }

                $payload = $response->json();
                $candidateContent = $payload['candidates'][0]['content'] ?? null;
                $parts = $candidateContent['parts'] ?? [];

                $functionCalls = [];
                $textParts = [];
                foreach ($parts as $part) {
                    if (isset($part['functionCall'])) {
                        $functionCalls[] = $part['functionCall'];
                    } elseif (isset($part['text'])) {
                        $textParts[] = $part['text'];
                    }
                }

                if (empty($functionCalls)) {
                    $finalReply = trim(implode("\n", $textParts));
                    break;
                }

                // Normalize model parts before echoing back to Gemini:
                // PHP json_encode turns empty array [] into JSON list [] instead of object {}
                // which triggers HTTP 400 on Proto fields like functionCall.args.
                $normalizedParts = [];
                foreach ($parts as $part) {
                    if (isset($part['functionCall']) && is_array($part['functionCall'])) {
                        $fc = $part['functionCall'];
                        $fcArgs = is_array($fc['args'] ?? null) ? $fc['args'] : [];
                        $fc['args'] = empty($fcArgs) ? new \stdClass() : (object) $fcArgs;
                        $part['functionCall'] = $fc;
                    }
                    if (isset($part['function_call']) && is_array($part['function_call'])) {
                        $fc = $part['function_call'];
                        $fcArgs = is_array($fc['args'] ?? null) ? $fc['args'] : [];
                        $fc['args'] = empty($fcArgs) ? new \stdClass() : (object) $fcArgs;
                        $part['function_call'] = $fc;
                    }
                    $normalizedParts[] = $part;
                }

                // Append Gemini's model turn with normalized functionCall parts
                $contents[] = [
                    'role' => 'model',
                    'parts' => $normalizedParts,
                ];

                // Execute each requested tool against live MySQL DB
                $fnResponseParts = [];
                foreach ($functionCalls as $call) {
                    $name = (string) ($call['name'] ?? '');
                    $args = is_array($call['args'] ?? null) ? $call['args'] : [];
                    $data = $this->executeTool($name, $args);

                    $toolResults[] = [
                        'toolName' => $name,
                        'args' => empty($args) ? new \stdClass() : (object) $args,
                        'data' => $data,
                    ];

                    $fnResponseParts[] = [
                        'functionResponse' => [
                            'name' => $name,
                            'response' => (object) [
                                'name' => $name,
                                'content' => empty($data) ? new \stdClass() : (object) $data,
                            ],
                        ],
                    ];
                }

                $contents[] = [
                    'role' => 'user',
                    'parts' => $fnResponseParts,
                ];
            }

            if ($finalReply === '') {
                $finalReply = !empty($toolResults)
                    ? 'Here are the live results from your pharmacy inventory database:'
                    : 'I could not generate a response right now. Please try rephrasing your question.';
            }

            return response()->json([
                'configured' => true,
                'model' => $model,
                'reply' => $finalReply,
                'toolResults' => $toolResults,
            ]);
        } catch (\Throwable $e) {
            Log::error('Gemini assistant exception', ['message' => $e->getMessage()]);
            return response()->json([
                'configured' => true,
                'error' => 'Network error contacting Google Gemini API. Please check internet connectivity and try again.',
                'toolResults' => $toolResults,
            ], 502);
        }
    }

    private function executeTool(string $name, array $args): array
    {
        return match ($name) {
            'getLowStockMedicines' => $this->getLowStockMedicines(),
            'getExpiringMedicines' => $this->getExpiringMedicines(),
            'searchMedicine' => $this->searchMedicine((string) ($args['query'] ?? '')),
            'getStockSummary' => $this->getStockSummary(),
            default => ['error' => "Unknown tool: {$name}"],
        };
    }

    private function runHeuristicTool(string $message): array
    {
        $m = strtolower($message);
        if (str_contains($m, 'low') || str_contains($m, 'out of stock') || str_contains($m, 'reorder')) {
            return [['toolName' => 'getLowStockMedicines', 'args' => [], 'data' => $this->getLowStockMedicines()]];
        }
        if (str_contains($m, 'expir')) {
            return [['toolName' => 'getExpiringMedicines', 'args' => [], 'data' => $this->getExpiringMedicines()]];
        }
        if (str_contains($m, 'summary') || str_contains($m, 'overview') || str_contains($m, 'bill') || str_contains($m, 'movement')) {
            return [['toolName' => 'getStockSummary', 'args' => [], 'data' => $this->getStockSummary()]];
        }

        // Try extracting a medicine search keyword
        $cleaned = trim((string) preg_replace('/\b(check|find|search|show|stock|for|of|medicine|tablet|tablets|price|expiry|batch|is|in|available|what|tell|me|about|how|many)\b/i', '', $message));
        $cleaned = trim((string) preg_replace('/[^a-zA-Z0-9\s\-]/', '', $cleaned));
        if (strlen($cleaned) >= 2) {
            $res = $this->searchMedicine($cleaned);
            if (!empty($res['medicines'])) {
                return [['toolName' => 'searchMedicine', 'args' => ['query' => $cleaned], 'data' => $res]];
            }
        }
        return [];
    }

    private function daysUntil(string $dateStr): int
    {
        return (int) round((strtotime($dateStr) - strtotime(ClinicService::today())) / 86400);
    }

    private function formatMed(Medicine $m, $suppliers): array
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
            'supplierName' => $sup?->company_name ?? '—',
            'purchasePrice' => (float) $m->purchase_price,
            'mrp' => (float) $m->mrp,
            'gstApplicable' => (bool) $m->gst_applicable,
            'stockQty' => (int) $m->stock_qty,
            'reorderLevel' => (int) $m->reorder_level,
            'unit' => $m->unit ?? 'Strips',
            'expiryDate' => (string) $m->expiry_date,
            'daysLeft' => $daysLeft,
            'stockStatus' => $stockStatus,
            'expiryStatus' => $expiryStatus,
        ];
    }

    private function getLowStockMedicines(): array
    {
        $suppliers = Supplier::all()->keyBy('id');
        $items = Medicine::query()
            ->whereColumn('stock_qty', '<=', 'reorder_level')
            ->orderBy('stock_qty')
            ->get()
            ->map(fn ($m) => $this->formatMed($m, $suppliers))
            ->values()
            ->all();

        return [
            'count' => count($items),
            'medicines' => $items,
        ];
    }

    private function getExpiringMedicines(): array
    {
        $suppliers = Supplier::all()->keyBy('id');
        $items = Medicine::all()
            ->map(fn ($m) => $this->formatMed($m, $suppliers))
            ->filter(fn ($m) => $m['expiryStatus'] !== 'OK')
            ->sortBy('daysLeft')
            ->values()
            ->all();

        return [
            'count' => count($items),
            'expiredCount' => count(array_filter($items, fn ($m) => $m['expiryStatus'] === 'EXPIRED')),
            'expiring30Count' => count(array_filter($items, fn ($m) => $m['expiryStatus'] === 'EXPIRING_30')),
            'expiring60Count' => count(array_filter($items, fn ($m) => $m['expiryStatus'] === 'EXPIRING_60')),
            'medicines' => $items,
        ];
    }

    private function searchMedicine(string $query): array
    {
        $q = strtolower(trim($query));
        $suppliers = Supplier::all()->keyBy('id');
        $items = Medicine::all()
            ->map(fn ($m) => $this->formatMed($m, $suppliers))
            ->filter(function ($m) use ($q) {
                if ($q === '') return false;
                $hay = strtolower("{$m['brandName']} {$m['genericName']} {$m['sku']} {$m['batchNumber']} {$m['manufacturer']} {$m['supplierName']} {$m['category']}");
                return str_contains($hay, $q);
            })
            ->values()
            ->all();

        return [
            'query' => $query,
            'count' => count($items),
            'medicines' => $items,
        ];
    }

    private function getStockSummary(): array
    {
        $meds = Medicine::all();
        $suppliers = Supplier::all()->keyBy('id');
        $expired = 0;
        $expiringSoon = 0;
        $lowStock = 0;
        $outOfStock = 0;
        $inventoryValue = 0;

        foreach ($meds as $m) {
            $days = $this->daysUntil((string) $m->expiry_date);
            if ($days < 0) $expired++;
            elseif ($days <= 60) $expiringSoon++;

            if ($m->stock_qty <= 0) $outOfStock++;
            elseif ($m->stock_qty <= $m->reorder_level) $lowStock++;

            $inventoryValue += ((float) $m->purchase_price) * ((int) $m->stock_qty);
        }

        $medMap = $meds->keyBy('id');
        $recentMovements = StockMovement::query()
            ->orderByDesc('created_at')
            ->limit(5)
            ->get()
            ->map(function ($mv) use ($medMap) {
                $med = $medMap->get($mv->medicine_id);
                return [
                    'brandName' => $med?->brand_name ?? 'Unknown',
                    'movementType' => $mv->movement_type,
                    'quantity' => (int) $mv->quantity,
                    'newStock' => (int) $mv->new_stock,
                    'date' => optional($mv->created_at)->format('Y-m-d'),
                ];
            })->values()->all();

        $pendingBills = SupplierBill::query()
            ->where('status', '!=', 'PAID')
            ->orderBy('due_date')
            ->limit(5)
            ->get()
            ->map(fn ($b) => [
                'invoiceNo' => $b->invoice_no,
                'supplierName' => $suppliers->get($b->supplier_id)?->company_name ?? 'Unknown',
                'balanceDue' => (float) $b->balance_due,
                'status' => $b->status,
                'dueDate' => (string) ($b->due_date ?? ''),
            ])->values()->all();

        return [
            'totalMedicines' => $meds->count(),
            'totalSuppliers' => $suppliers->count(),
            'lowStockCount' => $lowStock,
            'outOfStockCount' => $outOfStock,
            'expiredCount' => $expired,
            'expiringSoonCount' => $expiringSoon,
            'inventoryValue' => round($inventoryValue, 2),
            'totalSupplierDue' => round((float) SupplierBill::sum('balance_due'), 2),
            'pendingBillsCount' => SupplierBill::where('status', '!=', 'PAID')->count(),
            'recentMovements' => $recentMovements,
            'pendingBills' => $pendingBills,
        ];
    }
}

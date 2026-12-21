<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\TokenAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class UploadController extends Controller
{
    public function store(Request $request)
    {
        $session = TokenAuthService::getSession($request);
        if (!$session) return response()->json(['error' => 'Unauthorized.'], 401);

        if (!$request->hasFile('file')) {
            return response()->json(['error' => 'Please select a file to upload.'], 400);
        }

        $file = $request->file('file');
        $mime = $file->getMimeType() ?: '';
        if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], true)) {
            return response()->json(['error' => 'Only JPG, PNG, WebP, or PDF files are allowed.'], 400);
        }
        if ($file->getSize() > 10 * 1024 * 1024) {
            return response()->json(['error' => 'File must be 10 MB or smaller.'], 400);
        }

        $folder = trim((string) $request->input('folder', 'auracare/lab-reports'), '/');
        $name = Str::uuid() . '.' . ($file->getClientOriginalExtension() ?: 'bin');
        $path = $file->storeAs($folder, $name, 'public');

        return response()->json([
            'secure_url' => '/storage/' . $path,
            'public_id' => $path,
            'mimeType' => $mime,
            'folder' => $folder,
        ]);
    }
}

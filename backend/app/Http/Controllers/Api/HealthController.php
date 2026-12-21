<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;

class HealthController extends Controller
{
    public function index()
    {
        try {
            $count = (int) DB::table('users')->count();
            return response()->json([
                'configured' => true,
                'connected' => true,
                'seeded' => $count > 0,
                'database' => config('database.connections.mysql.database', 'medicine'),
                'engine' => 'laravel-mysql-xampp',
                'userCount' => $count,
                'diagnosis' => null,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'configured' => true,
                'connected' => false,
                'seeded' => false,
                'database' => config('database.connections.mysql.database', 'medicine'),
                'engine' => 'laravel-mysql-xampp',
                'diagnosis' => $e->getMessage(),
            ], 503);
        }
    }
}

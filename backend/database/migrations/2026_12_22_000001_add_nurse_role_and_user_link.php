<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Expand users.role enum to include NURSE as a strict 4th role
        DB::statement("ALTER TABLE `users` MODIFY COLUMN `role` ENUM('PATIENT','DOCTOR','RECEPTIONIST','NURSE') NOT NULL");

        // Link nurses table records to login user accounts
        if (Schema::hasTable('nurses') && !Schema::hasColumn('nurses', 'user_id')) {
            Schema::table('nurses', function (Blueprint $table) {
                $table->string('user_id', 36)->nullable()->after('id')->index();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('nurses') && Schema::hasColumn('nurses', 'user_id')) {
            Schema::table('nurses', function (Blueprint $table) {
                $table->dropColumn('user_id');
            });
        }
        DB::statement("ALTER TABLE `users` MODIFY COLUMN `role` ENUM('PATIENT','DOCTOR','RECEPTIONIST') NOT NULL");
    }
};

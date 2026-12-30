<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Feature 1: Dedicated Nurse Section tables
        if (!Schema::hasTable('nurses')) {
            Schema::create('nurses', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('nurse_code', 30)->unique();
                $table->string('name', 120);
                $table->string('phone', 30);
                $table->string('qualification', 120)->default('B.Sc Nursing');
                $table->string('specialization', 80)->default('General');
                $table->string('assigned_room', 80)->default('General Ward');
                $table->string('assigned_doctor_id', 36)->nullable()->index();
                $table->enum('default_shift', ['MORNING', 'AFTERNOON', 'EVENING'])->default('MORNING');
                $table->enum('status', ['ON_DUTY', 'ON_LEAVE', 'OFF_SHIFT'])->default('ON_DUTY');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('nurse_shifts')) {
            Schema::create('nurse_shifts', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('nurse_id', 36)->index();
                $table->string('day_of_week', 10); // Mon..Sun
                $table->date('shift_date')->nullable()->index();
                $table->enum('shift_type', ['MORNING', 'AFTERNOON', 'EVENING']);
                $table->string('assigned_room', 80)->default('General Ward');
                $table->boolean('is_cover')->default(false);
                $table->string('replaced_nurse_id', 36)->nullable()->index();
                $table->timestamps();

                $table->foreign('nurse_id')->references('id')->on('nurses')->onDelete('cascade');
                $table->index(['day_of_week', 'shift_type']);
            });
        }

        if (!Schema::hasTable('nurse_leaves')) {
            Schema::create('nurse_leaves', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('nurse_id', 36)->index();
                $table->date('start_date');
                $table->date('end_date');
                $table->enum('shift_type', ['MORNING', 'AFTERNOON', 'EVENING', 'ALL_DAY'])->default('ALL_DAY');
                $table->text('reason');
                $table->enum('leave_type', ['SICK', 'CASUAL', 'EMERGENCY'])->default('CASUAL');
                $table->enum('status', ['PENDING', 'APPROVED', 'REJECTED'])->default('PENDING')->index();
                $table->string('replacement_nurse_id', 36)->nullable()->index();
                $table->string('reviewed_by', 120)->nullable();
                $table->timestamps();

                $table->foreign('nurse_id')->references('id')->on('nurses')->onDelete('cascade');
            });
        }

        // Feature 2: Full Doctor Information Chart columns on `users`
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (!Schema::hasColumn('users', 'registration_no')) {
                    $table->string('registration_no', 60)->nullable();
                }
                if (!Schema::hasColumn('users', 'languages')) {
                    $table->text('languages')->nullable();
                }
                if (!Schema::hasColumn('users', 'available_days')) {
                    $table->text('available_days')->nullable();
                }
                if (!Schema::hasColumn('users', 'available_time_slots')) {
                    $table->text('available_time_slots')->nullable();
                }
                if (!Schema::hasColumn('users', 'avg_consult_minutes')) {
                    $table->integer('avg_consult_minutes')->default(10);
                }
                if (!Schema::hasColumn('users', 'bio')) {
                    $table->text('bio')->nullable();
                }
            });
        }

        // Feature 3: Printable Patient ID Card & Vitals columns on `patients`
        if (Schema::hasTable('patients')) {
            Schema::table('patients', function (Blueprint $table) {
                if (!Schema::hasColumn('patients', 'address')) {
                    $table->string('address', 255)->nullable();
                }
                if (!Schema::hasColumn('patients', 'latest_symptoms')) {
                    $table->text('latest_symptoms')->nullable();
                }
                if (!Schema::hasColumn('patients', 'disease_type')) {
                    $table->string('disease_type', 100)->nullable();
                }
                if (!Schema::hasColumn('patients', 'vitals_temperature')) {
                    $table->string('vitals_temperature', 30)->nullable();
                }
                if (!Schema::hasColumn('patients', 'vitals_pulse')) {
                    $table->string('vitals_pulse', 30)->nullable();
                }
            });
        }

        // Extra appointment vitals / disease fields for ID Card
        if (Schema::hasTable('appointments')) {
            Schema::table('appointments', function (Blueprint $table) {
                if (!Schema::hasColumn('appointments', 'disease_type')) {
                    $table->string('disease_type', 100)->nullable();
                }
                if (!Schema::hasColumn('appointments', 'vitals_pulse')) {
                    $table->string('vitals_pulse', 30)->nullable();
                }
                if (!Schema::hasColumn('appointments', 'vitals_weight')) {
                    $table->string('vitals_weight', 30)->nullable();
                }
                if (!Schema::hasColumn('appointments', 'vitals_sugar')) {
                    $table->string('vitals_sugar', 30)->nullable();
                }
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('nurse_leaves');
        Schema::dropIfExists('nurse_shifts');
        Schema::dropIfExists('nurses');
    }
};

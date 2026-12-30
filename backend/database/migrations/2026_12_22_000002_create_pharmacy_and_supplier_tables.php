<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('suppliers')) {
            Schema::create('suppliers', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('supplier_code', 30)->unique();
                $table->string('company_name', 160);
                $table->string('contact_person', 120)->nullable();
                $table->string('phone', 30);
                $table->string('email', 160)->nullable();
                $table->string('address', 255)->nullable();
                $table->string('gstin', 40)->nullable();
                $table->string('drug_license_no', 60)->nullable();
                $table->text('supplied_brands')->nullable();
                $table->enum('status', ['ACTIVE', 'INACTIVE'])->default('ACTIVE');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('medicines')) {
            Schema::create('medicines', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('sku', 40)->unique();
                $table->string('brand_name', 140);
                $table->string('generic_name', 160);
                $table->string('category', 60)->default('Tablets');
                $table->string('strength', 60)->nullable();
                $table->string('batch_number', 60);
                $table->string('manufacturer', 120)->nullable();
                $table->string('supplier_id', 36)->nullable()->index();
                $table->decimal('purchase_price', 10, 2)->default(0);
                $table->decimal('mrp', 10, 2)->default(0);
                $table->boolean('gst_applicable')->default(true);
                $table->integer('reorder_level')->default(20);
                $table->integer('stock_qty')->default(0);
                $table->string('unit', 40)->default('Strips');
                $table->date('expiry_date')->index();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('stock_movements')) {
            Schema::create('stock_movements', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('medicine_id', 36)->index();
                $table->string('supplier_id', 36)->nullable()->index();
                $table->enum('movement_type', ['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT'])->default('STOCK_IN');
                $table->integer('quantity');
                $table->integer('previous_stock')->default(0);
                $table->integer('new_stock')->default(0);
                $table->decimal('unit_price', 10, 2)->default(0);
                $table->string('reference_no', 80)->nullable();
                $table->string('notes', 255)->nullable();
                $table->string('performed_by', 120)->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('supplier_bills')) {
            Schema::create('supplier_bills', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('invoice_no', 60)->unique();
                $table->string('supplier_id', 36)->index();
                $table->text('items_summary')->nullable();
                $table->date('bill_date');
                $table->date('due_date')->nullable();
                $table->decimal('subtotal', 12, 2)->default(0);
                $table->decimal('gst_amount', 12, 2)->default(0);
                $table->decimal('total_amount', 12, 2)->default(0);
                $table->decimal('paid_amount', 12, 2)->default(0);
                $table->decimal('balance_due', 12, 2)->default(0);
                $table->enum('payment_mode', ['NONE', 'CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'])->default('NONE');
                $table->enum('status', ['PAID', 'PARTIAL', 'PENDING'])->default('PENDING');
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('supplier_payments')) {
            Schema::create('supplier_payments', function (Blueprint $table) {
                $table->string('id', 36)->primary();
                $table->string('bill_id', 36)->index();
                $table->string('supplier_id', 36)->index();
                $table->decimal('amount', 12, 2);
                $table->enum('payment_mode', ['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'])->default('UPI');
                $table->date('payment_date');
                $table->string('reference_note', 160)->nullable();
                $table->string('recorded_by', 120)->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('supplier_payments');
        Schema::dropIfExists('supplier_bills');
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('medicines');
        Schema::dropIfExists('suppliers');
    }
};

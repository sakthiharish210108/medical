<?php

use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\AppointmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DoctorController;
use App\Http\Controllers\Api\GeminiAssistantController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\NurseController;
use App\Http\Controllers\Api\PatientController;
use App\Http\Controllers\Api\PharmacyController;
use App\Http\Controllers\Api\PrescriptionController;
use App\Http\Controllers\Api\PublicQueueController;
use App\Http\Controllers\Api\SeedController;
use App\Http\Controllers\Api\UploadController;
use Illuminate\Support\Facades\Route;

Route::get('/health', [HealthController::class, 'index']);
Route::match(['get', 'post'], '/seed', [SeedController::class, 'run']);
Route::get('/queue/public', [PublicQueueController::class, 'index']);

// Auth
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/logout', [AuthController::class, 'logout']);
Route::get('/auth/session', [AuthController::class, 'session']);

// Doctors (Full Doctor Information Chart + Availability)
Route::get('/doctors', [DoctorController::class, 'index']);
Route::patch('/doctors', [DoctorController::class, 'updateAvailability']);

// Nurses (List, Weekly Timetable, Leaves, Smart Replacement Suggestions)
Route::get('/nurses', [NurseController::class, 'index']);
Route::post('/nurses', [NurseController::class, 'store']);
Route::get('/nurses/timetable', [NurseController::class, 'timetable']);
Route::post('/nurses/timetable', [NurseController::class, 'assignShift']);
Route::get('/nurses/leaves', [NurseController::class, 'leaves']);
Route::post('/nurses/leaves', [NurseController::class, 'storeLeave']);
Route::patch('/nurses/leaves/{id}/status', [NurseController::class, 'updateLeaveStatus']);
Route::post('/nurses/leaves/{id}/reassign', [NurseController::class, 'reassignLeave']);
Route::get('/nurses/leaves/{id}/suggestions', [NurseController::class, 'suggestReplacements']);
Route::put('/nurses/{id}', [NurseController::class, 'update']);

// Pharmacy & Supplier Management
Route::get('/pharmacy/overview', [PharmacyController::class, 'overview']);
Route::get('/pharmacy/medicines', [PharmacyController::class, 'medicines']);
Route::post('/pharmacy/medicines', [PharmacyController::class, 'storeMedicine']);
Route::put('/pharmacy/medicines/{id}', [PharmacyController::class, 'updateMedicine']);
Route::post('/pharmacy/medicines/{id}/stock-in', [PharmacyController::class, 'stockIn']);
Route::post('/pharmacy/medicines/{id}/stock-out', [PharmacyController::class, 'stockOut']);
Route::get('/pharmacy/movements', [PharmacyController::class, 'movements']);
Route::get('/pharmacy/alerts/expiry', [PharmacyController::class, 'expiryAlerts']);
Route::get('/pharmacy/suppliers', [PharmacyController::class, 'suppliers']);
Route::post('/pharmacy/suppliers', [PharmacyController::class, 'storeSupplier']);
Route::get('/pharmacy/suppliers/{id}/history', [PharmacyController::class, 'supplierHistory']);
Route::put('/pharmacy/suppliers/{id}', [PharmacyController::class, 'updateSupplier']);
Route::get('/pharmacy/bills', [PharmacyController::class, 'bills']);
Route::post('/pharmacy/bills', [PharmacyController::class, 'storeBill']);
Route::post('/pharmacy/bills/{id}/payments', [PharmacyController::class, 'recordPayment']);

// Patients & Printable Patient ID Card
Route::get('/patients', [PatientController::class, 'index']);
Route::post('/patients', [PatientController::class, 'store']);
Route::get('/patients/lookup', [PatientController::class, 'lookup']);
Route::post('/patients/lab-reports', [PatientController::class, 'attachLabReport']);
Route::get('/patients/{id}/id-card', [PatientController::class, 'idCard']);
Route::patch('/patients/{id}', [PatientController::class, 'update']);

// Appointments & Queue
Route::get('/appointments', [AppointmentController::class, 'index']);
Route::post('/appointments', [AppointmentController::class, 'store']);
Route::get('/appointments/{id}', [AppointmentController::class, 'show']);
Route::patch('/appointments/{id}', [AppointmentController::class, 'update']);

// Prescriptions & Printable GST Rx
Route::get('/prescriptions', [PrescriptionController::class, 'index']);
Route::post('/prescriptions', [PrescriptionController::class, 'store']);
Route::get('/prescriptions/{id}/pdf', [PrescriptionController::class, 'pdf']);

// AI Endpoints
Route::post('/ai/triage', [AiController::class, 'triage']);
Route::post('/ai/copilot', [AiController::class, 'copilot']);
Route::get('/ai/wait-time', [AiController::class, 'waitTime']);
Route::get('/ai/assistant/status', [GeminiAssistantController::class, 'status']);
Route::post('/ai/assistant', [GeminiAssistantController::class, 'chat']);

// File Uploads
Route::post('/upload', [UploadController::class, 'store']);

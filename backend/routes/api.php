<?php

use App\Http\Controllers\Api\AiController;
use App\Http\Controllers\Api\AppointmentController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DoctorController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\PatientController;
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

// Doctors
Route::get('/doctors', [DoctorController::class, 'index']);
Route::patch('/doctors', [DoctorController::class, 'updateAvailability']);

// Patients
Route::get('/patients', [PatientController::class, 'index']);
Route::post('/patients', [PatientController::class, 'store']);
Route::get('/patients/lookup', [PatientController::class, 'lookup']);
Route::post('/patients/lab-reports', [PatientController::class, 'attachLabReport']);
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

// File Uploads
Route::post('/upload', [UploadController::class, 'store']);

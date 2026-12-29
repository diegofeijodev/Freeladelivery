-- CreateEnum
CREATE TYPE "JobFunction" AS ENUM ('courier', 'helper', 'cashier', 'packer');

-- CreateEnum
CREATE TYPE "RegistrationStatus" AS ENUM ('draft', 'submitted', 'changes_requested', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "CnhCategory" AS ENUM ('ACC', 'A', 'B', 'C', 'D', 'E', 'AB', 'AC', 'AD', 'AE');

-- CreateEnum
CREATE TYPE "EarAnswer" AS ENUM ('yes', 'no', 'unknown');

-- CreateEnum
CREATE TYPE "CourseStatus" AS ENUM ('approved', 'awaiting_exam', 'not_done');

-- CreateEnum
CREATE TYPE "MotorcycleOwnership" AS ENUM ('own', 'rented', 'borrowed');

-- CreateEnum
CREATE TYPE "PlateUse" AS ENUM ('private', 'commercial', 'unknown');

-- CreateEnum
CREATE TYPE "PixKeyType" AS ENUM ('cpf', 'phone', 'email', 'random');

-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('face_photo', 'cnh_digital', 'cnh_front', 'cnh_back', 'crlv', 'course_proof');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('sent', 'accepted', 'rejected');

-- CreateEnum
CREATE TYPE "DocumentRejectReason" AS ENUM ('unreadable', 'cropped', 'expired', 'wrong_document', 'screenshot_or_copy', 'face_mismatch', 'other');

-- CreateEnum
CREATE TYPE "ConsentKind" AS ENUM ('terms', 'privacy', 'whatsapp');

-- CreateEnum
CREATE TYPE "Weekday" AS ENUM ('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');

-- CreateEnum
CREATE TYPE "RestaurantInterestStatus" AS ENUM ('new', 'contacted', 'partner', 'discarded');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('registration_submitted', 'registration_returned', 'registration_approved', 'registration_changes_requested', 'registration_rejected', 'document_viewed', 'document_reviewed', 'password_link_created', 'account_deleted', 'registrations_exported', 'restaurants_exported', 'restaurant_updated', 'restaurant_deleted', 'pricing_published');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "search_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "whatsapp" TEXT,
    "password_hash" TEXT NOT NULL,
    "is_staff" BOOLEAN NOT NULL DEFAULT false,
    "failed_logins" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "reset_token_hash" TEXT,
    "reset_token_expires_at" TIMESTAMPTZ(3),
    "reset_token_created_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "professionals" (
    "user_id" UUID NOT NULL,
    "status" "RegistrationStatus" NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 1,
    "city_id" INTEGER NOT NULL,
    "whatsapp_opt_in" BOOLEAN NOT NULL,
    "source" TEXT,
    "functions" "JobFunction"[] DEFAULT ARRAY[]::"JobFunction"[],
    "cpf" TEXT,
    "birth_date" DATE,
    "cep" TEXT,
    "street" TEXT,
    "number" TEXT,
    "complement" TEXT,
    "district" TEXT,
    "address_city_id" INTEGER,
    "availability" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "radius_km" INTEGER,
    "pix_key_type" "PixKeyType",
    "pix_key" TEXT,
    "emergency_name" TEXT,
    "emergency_phone" TEXT,
    "submitted_at" TIMESTAMPTZ(3),
    "decided_at" TIMESTAMPTZ(3),
    "decided_by" UUID,
    "decision_message" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "professionals_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "courier_profiles" (
    "user_id" UUID NOT NULL,
    "cnh_number" TEXT NOT NULL,
    "cnh_category" "CnhCategory" NOT NULL,
    "cnh_expires_on" DATE NOT NULL,
    "category_a_since" DATE,
    "ear" "EarAnswer" NOT NULL,
    "course_status" "CourseStatus" NOT NULL,
    "motorcycle_ownership" "MotorcycleOwnership" NOT NULL,
    "owner_authorized" BOOLEAN,
    "plate_use" "PlateUse" NOT NULL,
    "motorcycle_model" TEXT NOT NULL,
    "motorcycle_year" INTEGER NOT NULL,
    "plate" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "courier_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "DocumentKind" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'sent',
    "reject_reason" "DocumentRejectReason",
    "note" TEXT,
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consents" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "ConsentKind" NOT NULL,
    "version" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "ip" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cities" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "state" CHAR(2) NOT NULL,
    "search_name" TEXT NOT NULL,

    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_versions" (
    "version" INTEGER NOT NULL,
    "shift_hours" INTEGER NOT NULL,
    "arrival_cents" INTEGER NOT NULL,
    "bands" JSONB NOT NULL,
    "app_fee_cents" INTEGER NOT NULL,
    "pix_fee_cents" INTEGER NOT NULL,
    "insurance_fee_cents" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "published_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pricing_versions_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "restaurant_interests" (
    "id" UUID NOT NULL,
    "restaurant_name" TEXT NOT NULL,
    "search_name" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "contact_name" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "city_id" INTEGER NOT NULL,
    "functions" "JobFunction"[],
    "busy_days" "Weekday"[],
    "couriers_per_day" INTEGER NOT NULL,
    "status" "RestaurantInterestStatus" NOT NULL DEFAULT 'new',
    "note" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "restaurant_interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL,
    "actor_user_id" UUID,
    "action" "AuditAction" NOT NULL,
    "subject_id" UUID,
    "data" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_whatsapp_key" ON "users"("whatsapp");

-- CreateIndex
CREATE UNIQUE INDEX "users_reset_token_hash_key" ON "users"("reset_token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "professionals_cpf_key" ON "professionals"("cpf");

-- CreateIndex
CREATE INDEX "professionals_status_submitted_at_idx" ON "professionals"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "professionals_city_id_status_idx" ON "professionals"("city_id", "status");

-- CreateIndex
CREATE INDEX "professionals_created_at_idx" ON "professionals"("created_at" DESC);

-- CreateIndex
CREATE INDEX "professionals_functions_idx" ON "professionals" USING GIN ("functions");

-- CreateIndex
CREATE UNIQUE INDEX "documents_storage_key_key" ON "documents"("storage_key");

-- CreateIndex
CREATE UNIQUE INDEX "documents_user_id_kind_key" ON "documents"("user_id", "kind");

-- CreateIndex
CREATE INDEX "consents_user_id_kind_created_at_idx" ON "consents"("user_id", "kind", "created_at");

-- CreateIndex
CREATE INDEX "restaurant_interests_created_at_idx" ON "restaurant_interests"("created_at" DESC);

-- CreateIndex
CREATE INDEX "restaurant_interests_cnpj_created_at_idx" ON "restaurant_interests"("cnpj", "created_at");

-- CreateIndex
CREATE INDEX "audit_events_subject_id_created_at_idx" ON "audit_events"("subject_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professionals" ADD CONSTRAINT "professionals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professionals" ADD CONSTRAINT "professionals_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professionals" ADD CONSTRAINT "professionals_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professionals" ADD CONSTRAINT "professionals_address_city_id_fkey" FOREIGN KEY ("address_city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courier_profiles" ADD CONSTRAINT "courier_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "professionals"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "professionals"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consents" ADD CONSTRAINT "consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_versions" ADD CONSTRAINT "pricing_versions_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "restaurant_interests" ADD CONSTRAINT "restaurant_interests_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Travas simples, como última defesa. A regra de negócio mora em src/domain.

ALTER TABLE "users"
  ADD CONSTRAINT "users_email_lower" CHECK (email = lower(email)),
  ADD CONSTRAINT "users_whatsapp_format" CHECK (whatsapp ~ '^55[1-9][0-9]9[0-9]{8}$'),
  ADD CONSTRAINT "users_whatsapp_required" CHECK (is_staff OR whatsapp IS NOT NULL),
  ADD CONSTRAINT "users_failed_logins_positive" CHECK (failed_logins >= 0),
  ADD CONSTRAINT "users_reset_token_complete" CHECK (num_nonnulls(reset_token_hash, reset_token_expires_at, reset_token_created_at) IN (0, 3));

ALTER TABLE "professionals"
  ADD CONSTRAINT "professionals_cpf_format" CHECK (cpf ~ '^[0-9]{11}$'),
  ADD CONSTRAINT "professionals_cep_format" CHECK (cep ~ '^[0-9]{8}$'),
  ADD CONSTRAINT "professionals_personal_complete" CHECK (num_nonnulls(cpf, birth_date, cep, street, number, district, address_city_id) IN (0, 7)),
  ADD CONSTRAINT "professionals_payout_complete" CHECK (num_nonnulls(pix_key_type, pix_key, emergency_name, emergency_phone) IN (0, 4)),
  ADD CONSTRAINT "professionals_radius_range" CHECK (radius_km BETWEEN 1 AND 50),
  ADD CONSTRAINT "professionals_availability_values" CHECK (availability <@ ARRAY['mon_lunch', 'mon_afternoon', 'mon_dinner', 'mon_late_night', 'tue_lunch', 'tue_afternoon', 'tue_dinner', 'tue_late_night', 'wed_lunch', 'wed_afternoon', 'wed_dinner', 'wed_late_night', 'thu_lunch', 'thu_afternoon', 'thu_dinner', 'thu_late_night', 'fri_lunch', 'fri_afternoon', 'fri_dinner', 'fri_late_night', 'sat_lunch', 'sat_afternoon', 'sat_dinner', 'sat_late_night', 'sun_lunch', 'sun_afternoon', 'sun_dinner', 'sun_late_night']::text[]),
  ADD CONSTRAINT "professionals_submitted_has_date" CHECK (status = 'draft' OR submitted_at IS NOT NULL),
  ADD CONSTRAINT "professionals_rejected_has_reason" CHECK (status <> 'rejected' OR decision_message IS NOT NULL),
  ADD CONSTRAINT "professionals_version_positive" CHECK (version >= 1);

ALTER TABLE "courier_profiles"
  ADD CONSTRAINT "courier_profiles_cnh_format" CHECK (cnh_number ~ '^[0-9]{11}$'),
  ADD CONSTRAINT "courier_profiles_plate_format" CHECK (plate ~ '^[A-Z]{3}[0-9][0-9A-Z][0-9]{2}$'),
  ADD CONSTRAINT "courier_profiles_year_range" CHECK (motorcycle_year BETWEEN 1950 AND 2100),
  ADD CONSTRAINT "courier_profiles_owner_answer" CHECK ((motorcycle_ownership = 'own') = (owner_authorized IS NULL)),
  ADD CONSTRAINT "courier_profiles_category_a_date" CHECK ((cnh_category IN ('A', 'AB', 'AC', 'AD', 'AE')) = (category_a_since IS NOT NULL));

ALTER TABLE "documents"
  ADD CONSTRAINT "documents_mime_allowed" CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  ADD CONSTRAINT "documents_size_range" CHECK (size_bytes BETWEEN 1 AND 10485760),
  ADD CONSTRAINT "documents_rejected_has_reason" CHECK ((status = 'rejected') = (reject_reason IS NOT NULL)),
  ADD CONSTRAINT "documents_other_has_note" CHECK (reject_reason IS DISTINCT FROM 'other' OR note IS NOT NULL);

ALTER TABLE "consents"
  ADD CONSTRAINT "consents_required_granted" CHECK (kind = 'whatsapp' OR granted);

ALTER TABLE "pricing_versions"
  ADD CONSTRAINT "pricing_versions_cents_positive" CHECK (arrival_cents >= 0 AND app_fee_cents >= 0 AND pix_fee_cents >= 0 AND insurance_fee_cents >= 0),
  ADD CONSTRAINT "pricing_versions_shift_range" CHECK (shift_hours BETWEEN 1 AND 12),
  ADD CONSTRAINT "pricing_versions_bands_list" CHECK (jsonb_typeof(bands) = 'array' AND jsonb_array_length(bands) BETWEEN 1 AND 10);

ALTER TABLE "restaurant_interests"
  ADD CONSTRAINT "restaurant_interests_cnpj_format" CHECK (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  ADD CONSTRAINT "restaurant_interests_couriers_range" CHECK (couriers_per_day BETWEEN 0 AND 1000),
  ADD CONSTRAINT "restaurant_interests_lists_filled" CHECK (cardinality(functions) >= 1 AND cardinality(busy_days) >= 1);

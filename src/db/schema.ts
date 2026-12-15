import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * Mirrors schema.sql (the source of truth for the lab).
 * The lab intentionally has NO index on patients(last_name) - see Ticket #103.
 */

export const patients = pgTable(
  "patients",
  {
    patientId: serial("patient_id").primaryKey(),
    mrn: varchar("mrn", { length: 20 }).notNull(),
    firstName: varchar("first_name", { length: 60 }).notNull(),
    lastName: varchar("last_name", { length: 60 }).notNull(),
    dateOfBirth: date("date_of_birth").notNull(),
    phone: varchar("phone", { length: 20 }),
    email: varchar("email", { length: 120 }),
    insuranceProvider: varchar("insurance_provider", { length: 80 }),
    insuranceMemberId: varchar("insurance_member_id", { length: 30 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [unique("patients_mrn_unique").on(t.mrn)],
);

export const appUsers = pgTable(
  "app_users",
  {
    userId: serial("user_id").primaryKey(),
    username: varchar("username", { length: 50 }).notNull(),
    fullName: varchar("full_name", { length: 100 }).notNull(),
    email: varchar("email", { length: 120 }),
    role: varchar("role", { length: 20 }).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    isLocked: boolean("is_locked").default(false).notNull(),
    failedLoginAttempts: integer("failed_login_attempts").default(0).notNull(),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    passwordHash: varchar("password_hash", { length: 64 }).notNull(),
  },
  (t) => [unique("app_users_username_unique").on(t.username)],
);

export const appointments = pgTable(
  "appointments",
  {
    appointmentId: serial("appointment_id").primaryKey(),
    patientId: integer("patient_id").notNull(),
    providerName: varchar("provider_name", { length: 80 }).notNull(),
    department: varchar("department", { length: 50 }).notNull(),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    status: varchar("status", { length: 20 }).default("SCHEDULED").notNull(),
    reason: varchar("reason", { length: 200 }),
    createdBy: integer("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.patientId],
      foreignColumns: [patients.patientId],
      name: "appointments_patient_id_patients_patient_id_fk",
    }),
    foreignKey({
      columns: [t.createdBy],
      foreignColumns: [appUsers.userId],
      name: "appointments_created_by_app_users_user_id_fk",
    }),
    index("idx_appointments_patient_id").on(t.patientId),
  ],
);

export const insuranceClaims = pgTable(
  "insurance_claims",
  {
    claimId: serial("claim_id").primaryKey(),
    claimNumber: varchar("claim_number", { length: 30 }).notNull(),
    patientId: integer("patient_id").notNull(),
    appointmentId: integer("appointment_id"),
    amountBilled: numeric("amount_billed", { precision: 10, scale: 2 }).notNull(),
    amountApproved: numeric("amount_approved", { precision: 10, scale: 2 }),
    status: varchar("status", { length: 20 }).default("PENDING").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    denialReason: varchar("denial_reason", { length: 200 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.patientId],
      foreignColumns: [patients.patientId],
      name: "insurance_claims_patient_id_patients_patient_id_fk",
    }),
    index("idx_claims_patient_id").on(t.patientId),
  ],
);

export const apiLogs = pgTable(
  "api_logs",
  {
    logId: serial("log_id").primaryKey(),
    loggedAt: timestamp("logged_at", { withTimezone: true }).defaultNow().notNull(),
    method: varchar("method", { length: 10 }).notNull(),
    endpoint: varchar("endpoint", { length: 120 }).notNull(),
    statusCode: integer("status_code").notNull(),
    username: varchar("username", { length: 50 }),
    clientIp: varchar("client_ip", { length: 45 }),
    errorCode: varchar("error_code", { length: 40 }),
    message: varchar("message", { length: 300 }),
    latencyMs: integer("latency_ms"),
  },
  (t) => [index("idx_api_logs_logged_at").on(t.loggedAt)],
);

export const tickets = pgTable("tickets", {
  ticketId: integer("ticket_id").primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  priority: varchar("priority", { length: 2 }).notNull(),
  status: varchar("status", { length: 20 }).default("OPEN").notNull(),
  category: varchar("category", { length: 40 }).notNull(),
  reportedBy: varchar("reported_by", { length: 100 }).notNull(),
  assignedTo: varchar("assigned_to", { length: 100 }).default("L1 Agent").notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  escalatedToL2: boolean("escalated_to_l2").default(false).notNull(),
});

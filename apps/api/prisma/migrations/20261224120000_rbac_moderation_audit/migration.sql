-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "firebase_uid" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" SMALLINT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" UUID NOT NULL,
    "role_id" SMALLINT NOT NULL,
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "moderation_audit_log" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY,
    "actor_user_id" UUID NOT NULL,
    "target_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "action_timestamp" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_firebase_uid_key" ON "users"("firebase_uid");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE INDEX "user_roles_role_id_idx" ON "user_roles"("role_id");

-- CreateIndex
CREATE INDEX "moderation_audit_log_target_id_action_timestamp_idx" ON "moderation_audit_log"("target_id", "action_timestamp");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moderation_audit_log" ADD CONSTRAINT "moderation_audit_log_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Bonus 2 (TASK_DECOMPOSITION 13.5.1): the only allowed moderation actions.
ALTER TABLE "moderation_audit_log" ADD CONSTRAINT "moderation_audit_log_action_check"
    CHECK ("action" IN ('post_verify', 'post_unverify', 'post_verify_reverted', 'role_grant'));

-- The audit log is append-only: any UPDATE or DELETE raises an error.
CREATE FUNCTION "moderation_audit_log_reject_change"() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'moderation_audit_log is append-only (% refused)', TG_OP;
END;
$$;

CREATE TRIGGER "moderation_audit_log_append_only"
    BEFORE UPDATE OR DELETE ON "moderation_audit_log"
    FOR EACH ROW EXECUTE FUNCTION "moderation_audit_log_reject_change"();

-- TRUNCATE skips row triggers, so it is refused by a statement trigger.
CREATE TRIGGER "moderation_audit_log_no_truncate"
    BEFORE TRUNCATE ON "moderation_audit_log"
    FOR EACH STATEMENT EXECUTE FUNCTION "moderation_audit_log_reject_change"();

-- Seed the two roles.
INSERT INTO "roles" ("id", "name") VALUES (1, 'member'), (2, 'moderator');

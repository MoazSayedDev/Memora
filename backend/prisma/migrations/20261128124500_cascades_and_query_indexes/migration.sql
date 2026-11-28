ALTER TABLE "capsule_removed_members"
ALTER COLUMN "capsule_id" TYPE UUID USING "capsule_id"::uuid;

ALTER TABLE "capsules"
DROP CONSTRAINT "capsules_owner_id_fkey";
ALTER TABLE "capsules"
ADD CONSTRAINT "capsules_owner_id_fkey"
FOREIGN KEY ("owner_id") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "invitation_links"
DROP CONSTRAINT "invitation_links_capsule_id_fkey";
ALTER TABLE "invitation_links"
ADD CONSTRAINT "invitation_links_capsule_id_fkey"
FOREIGN KEY ("capsule_id") REFERENCES "capsules"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invitation_links"
DROP CONSTRAINT "invitation_links_created_by_fkey";
ALTER TABLE "invitation_links"
ADD CONSTRAINT "invitation_links_created_by_fkey"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "capsule_removed_members"
ADD CONSTRAINT "capsule_removed_members_capsule_id_fkey"
FOREIGN KEY ("capsule_id") REFERENCES "capsules"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "capsule_members"
DROP CONSTRAINT "capsule_members_capsule_id_fkey";
ALTER TABLE "capsule_members"
ADD CONSTRAINT "capsule_members_capsule_id_fkey"
FOREIGN KEY ("capsule_id") REFERENCES "capsules"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "capsule_members"
DROP CONSTRAINT "capsule_members_user_id_fkey";
ALTER TABLE "capsule_members"
ADD CONSTRAINT "capsule_members_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "capsule_entries"
DROP CONSTRAINT "capsule_entries_capsule_member_id_fkey";
ALTER TABLE "capsule_entries"
ADD CONSTRAINT "capsule_entries_capsule_member_id_fkey"
FOREIGN KEY ("capsule_member_id") REFERENCES "capsule_members"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "entry_attachments"
DROP CONSTRAINT "entry_attachments_entry_id_fkey";
ALTER TABLE "entry_attachments"
ADD CONSTRAINT "entry_attachments_entry_id_fkey"
FOREIGN KEY ("entry_id") REFERENCES "capsule_entries"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "refresh_tokens"
DROP CONSTRAINT "refresh_tokens_user_id_fkey";
ALTER TABLE "refresh_tokens"
ADD CONSTRAINT "refresh_tokens_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "capsules_owner_id_created_at_idx"
ON "capsules"("owner_id", "created_at");
CREATE INDEX "capsule_entries_capsule_member_id_created_at_idx"
ON "capsule_entries"("capsule_member_id", "created_at");
CREATE INDEX "capsule_members_capsule_id_joined_at_idx"
ON "capsule_members"("capsule_id", "joined_at");
CREATE INDEX "invitation_links_capsule_id_created_at_idx"
ON "invitation_links"("capsule_id", "created_at");

-- AlterEnum
ALTER TYPE "auth_event_type" ADD VALUE 'SESSION_REVOKED';

-- AlterTable
ALTER TABLE "app_refresh_tokens" ADD COLUMN     "ip" TEXT,
ADD COLUMN     "user_agent" TEXT;

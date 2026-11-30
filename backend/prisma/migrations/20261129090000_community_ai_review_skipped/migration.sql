-- Đánh dấu bài cộng đồng AI chưa kiểm duyệt đủ lúc đăng/sửa (chưa cấu hình, lỗi, quá giờ, chỉ lỗi bước "liên quan ăn uống").
-- Hai cột có thể rỗng; bài đăng trước migration này để NULL (không đánh dấu ngược). Tác vụ kiểm duyệt lại đọc theo chỉ mục.

-- CreateEnum
CREATE TYPE "AiReviewSkipReason" AS ENUM ('KHONG_CAU_HINH', 'LOI', 'QUA_GIO', 'MOT_PHAN');

-- AlterTable
ALTER TABLE "CommunityPost" ADD COLUMN     "aiReviewSkipReason" "AiReviewSkipReason",
ADD COLUMN     "aiReviewSkippedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "CommunityPost_aiReviewSkippedAt_idx" ON "CommunityPost"("aiReviewSkippedAt");

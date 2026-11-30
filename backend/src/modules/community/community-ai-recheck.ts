import cron from "node-cron";
import { prisma } from "../../lib/prisma.js";
import { openAIClient } from "../ai/openai.service.js";
import { type PostReview, reviewCommunityPost, reviewData, reviewTextOf } from "./community-ai-review.js";
import { readMemberRecipe } from "./community-member-recipe.js";

/**
 * Kiểm duyệt lại bài "chưa kiểm" (AI lỗi/quá giờ/chưa cấu hình lúc đăng hoặc sửa): mỗi 15 phút, chỉ khi OpenAI đã cấu hình, lấy tối
 * đa RECHECK_BATCH bài cũ nhất (chưa bị ẩn, không đang chờ duyệt), chạy lại đúng hàm kiểm duyệt. Sạch → xóa dấu; nghi vấn → chờ
 * duyệt như luồng đăng bài; vẫn không kiểm được → giữ dấu, lần sau thử lại. Không gửi thông báo, không đánh dấu ngược bài cũ.
 * shortcut: bài nào lỗi mãi (vd. ảnh hỏng) vẫn đứng đầu hàng; nếu có hơn RECHECK_BATCH bài như vậy thì thêm số lần thử để bỏ qua.
 */
export const RECHECK_BATCH = 20;
export const RECHECK_CRON = "*/15 * * * *";

type Review = (input: { text: string; imageUrls: string[] }) => Promise<PostReview>;

export async function recheckSkippedPosts(review: Review = reviewCommunityPost, configured = openAIClient !== null, now = new Date()) {
  const summary = { checked: 0, cleared: 0, flagged: 0, stillSkipped: 0 };
  if (!configured) return summary;
  const posts = await prisma.communityPost.findMany({
    where: { aiReviewSkippedAt: { not: null }, hiddenAt: null, pendingReviewAt: null },
    orderBy: { aiReviewSkippedAt: "asc" },
    take: RECHECK_BATCH,
    select: { id: true, content: true, memberRecipe: true, aiReviewSkippedAt: true, images: { select: { url: true }, orderBy: { position: "asc" } } },
  });
  for (const post of posts) {
    const result = await review({ text: reviewTextOf(post.content, readMemberRecipe(post.memberRecipe)), imageUrls: post.images.map((image) => image.url) });
    summary.checked += 1;
    if (result.skipped) {
      summary.stillSkipped += 1;
      continue;
    }
    // Chỉ ghi khi bài chưa đổi trong lúc kiểm (tác giả sửa bài thì dấu được đặt lại theo lần sửa đó).
    const updated = await prisma.communityPost.updateMany({ where: { id: post.id, aiReviewSkippedAt: post.aiReviewSkippedAt }, data: reviewData(result, now) });
    if (updated.count) summary[result.flagged ? "flagged" : "cleared"] += 1;
  }
  // Chỉ ghi số lượng, không ghi nội dung bài.
  if (summary.checked) {
    console.info(`Kiểm duyệt lại bài cộng đồng: ${summary.checked} bài (sạch ${summary.cleared}, chờ duyệt ${summary.flagged}, `
      + `vẫn chưa kiểm được ${summary.stillSkipped}).`);
  }
  return summary;
}

/** Gọi một lần khi server khởi động. Chưa cấu hình OpenAI → không lên lịch. Lượt trước chưa xong thì bỏ lượt này. */
export function scheduleModerationRecheck() {
  if (!openAIClient) {
    console.log("Kiểm duyệt lại bài cộng đồng: tắt (chưa cấu hình OPENAI_API_KEY).");
    return null;
  }
  let running = false;
  console.log("Kiểm duyệt lại bài cộng đồng: mỗi 15 phút.");
  return cron.schedule(RECHECK_CRON, () => {
    if (running) return;
    running = true;
    void recheckSkippedPosts()
      .catch((error: unknown) => console.error("Kiểm duyệt lại bài cộng đồng lỗi:", error instanceof Error ? error.message : error))
      .finally(() => { running = false; });
  }, { name: "moderation-recheck" });
}

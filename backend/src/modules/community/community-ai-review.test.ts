import { describe, expect, it, vi } from "vitest";
import { createPostReviewer, REVIEW_TIMEOUT_MS, reviewData, reviewTextOf } from "./community-ai-review.js";

vi.mock("../../config/env.js", () => ({ env: { OPENAI_MODEL: "gpt-5-mini" } }));

// Client giả lập (Moderation API + Responses API), không gọi OpenAI thật.
function fakeClient({ flagged = false, categories = {}, foodRelated = true, moderationError, topicError }: {
  flagged?: boolean; categories?: Record<string, boolean>; foodRelated?: boolean; moderationError?: Error; topicError?: Error;
} = {}) {
  const moderations = { create: vi.fn(async () => {
    if (moderationError) throw moderationError;
    return { results: [{ flagged, categories }] };
  }) };
  const responses = { create: vi.fn(async () => {
    if (topicError) throw topicError;
    return { output_text: JSON.stringify({ foodRelated, reason: foodRelated ? "Bài về món ăn." : "Quảng cáo bán điện thoại." }) };
  }) };
  return { client: { moderations, responses } as never, moderations, responses };
}
const post = { text: "Hôm nay mình nấu canh chua cá lóc.", imageUrls: ["https://res.cloudinary.com/demo/a.jpg"] };

describe("createPostReviewer", () => {
  it("bài sạch, liên quan ăn uống → không đánh dấu; hai bước gọi song song, chung tín hiệu hủy, không thử lại", async () => {
    const fake = fakeClient();
    await expect(createPostReviewer(fake.client, "gpt-5-mini", "omni-moderation-latest")(post)).resolves.toEqual({ flagged: false, reason: null, skipped: null });
    const [body, options] = fake.moderations.create.mock.calls[0] as unknown as [{ model: string; input: unknown[] }, object];
    expect(body.model).toBe("omni-moderation-latest"); // model kiểm duyệt từ OPENAI_MODERATION_MODEL (audit M6)
    expect(body.input).toEqual([{ type: "text", text: post.text }, { type: "image_url", image_url: { url: post.imageUrls[0] } }]);
    expect(options).toEqual({ signal: expect.any(AbortSignal), maxRetries: 0 });
    const [, topicOptions] = fake.responses.create.mock.calls[0] as unknown as [object, object];
    expect(topicOptions).toBe(options); // cùng một hạn 8 giây
  });

  it("Moderation API đánh dấu → lý do nêu nhóm vi phạm bằng tiếng Việt", async () => {
    const fake = fakeClient({ flagged: true, categories: { violence: true, "violence/graphic": true, hate: false } });
    await expect(createPostReviewer(fake.client, "m", "mod")(post)).resolves.toEqual({ flagged: true, reason: "Nội dung nhạy cảm (bạo lực)", skipped: null });
  });

  it("không liên quan ăn uống → đánh dấu kèm lý do của model", async () => {
    const fake = fakeClient({ foodRelated: false });
    const review = await createPostReviewer(fake.client, "m", "mod")({ text: "Bán điện thoại giá rẻ", imageUrls: [] });
    expect(review).toEqual({ flagged: true, reason: "Có thể không liên quan ăn uống: Quảng cáo bán điện thoại.", skipped: null });
  });

  it("Moderation API lỗi → đăng như thường, dấu chưa kiểm LOI", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const fake = fakeClient({ moderationError: new Error("500 Internal Server Error") });
    await expect(createPostReviewer(fake.client, "m", "mod")(post)).resolves.toEqual({ flagged: false, reason: null, skipped: "LOI" });
  });

  it("quá 8 giây → hủy cả hai lần gọi, đăng như dự phòng, dấu chưa kiểm QUA_GIO", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const hang = vi.fn((_body: unknown, options: { signal: AbortSignal }) => new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new Error("aborted")));
    }));
    const client = { moderations: { create: hang }, responses: { create: hang } } as never;
    const pending = createPostReviewer(client, "m", "mod")(post);
    await vi.advanceTimersByTimeAsync(REVIEW_TIMEOUT_MS - 1);
    expect(hang).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toEqual({ flagged: false, reason: null, skipped: "QUA_GIO" });
    vi.useRealTimers();
  });

  it("chỉ bước kiểm chủ đề lỗi → dùng kết quả Moderation; sạch thì dấu chưa kiểm MOT_PHAN, nghi vấn thì chờ duyệt (không dấu)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const clean = fakeClient({ topicError: new Error("500") });
    await expect(createPostReviewer(clean.client, "m", "mod")(post)).resolves.toEqual({ flagged: false, reason: null, skipped: "MOT_PHAN" });
    const flagged = fakeClient({ flagged: true, categories: { harassment: true }, topicError: new Error("500") });
    await expect(createPostReviewer(flagged.client, "m", "mod")(post))
      .resolves.toEqual({ flagged: true, reason: "Nội dung nhạy cảm (quấy rối)", skipped: null });
  });

  it("không có key → dấu chưa kiểm KHONG_CAU_HINH, không gọi API", async () => {
    await expect(createPostReviewer(null, "m", "mod")(post)).resolves.toEqual({ flagged: false, reason: null, skipped: "KHONG_CAU_HINH" });
  });

  it("bài trống (không chữ, không ảnh) → không cần kiểm, không dấu", async () => {
    const fake = fakeClient();
    await expect(createPostReviewer(fake.client, "m", "mod")({ text: "  ", imageUrls: [] })).resolves.toEqual({ flagged: false, reason: null, skipped: null });
    expect(fake.moderations.create).not.toHaveBeenCalled();
  });
});

describe("reviewData, reviewTextOf", () => {
  it("nghi vấn → chờ duyệt, bỏ dấu chưa kiểm; sạch → bỏ chờ duyệt và dấu; chưa kiểm đủ → chỉ đặt dấu (giữ trạng thái chờ duyệt)", () => {
    const now = new Date("2026-11-12T00:00:00.000Z");
    expect(reviewData({ flagged: true, reason: "x", skipped: null }, now))
      .toEqual({ pendingReviewAt: now, aiReviewReason: "x", aiReviewSkippedAt: null, aiReviewSkipReason: null });
    expect(reviewData({ flagged: false, reason: null, skipped: null }, now))
      .toEqual({ pendingReviewAt: null, aiReviewReason: null, aiReviewSkippedAt: null, aiReviewSkipReason: null });
    for (const skipped of ["KHONG_CAU_HINH", "LOI", "QUA_GIO", "MOT_PHAN"] as const) {
      expect(reviewData({ flagged: false, reason: null, skipped }, now)).toEqual({ aiReviewSkippedAt: now, aiReviewSkipReason: skipped });
    }
  });

  it("công thức tự viết cũng được đem đi kiểm", () => {
    const text = reviewTextOf("Chia sẻ", { name: "Gỏi cuốn", ingredients: [{ name: "Bánh tráng" }], steps: ["Cuốn"] });
    expect(text.split("\n")).toEqual(["Chia sẻ", "Gỏi cuốn", "Bánh tráng", "Cuốn"]);
  });
});

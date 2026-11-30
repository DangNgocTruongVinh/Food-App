import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  updateMany: vi.fn(),
  schedule: vi.fn(),
  client: null as object | null,
}));
vi.mock("../../config/env.js", () => ({ env: { OPENAI_MODEL: "gpt-5-mini", OPENAI_MODERATION_MODEL: "omni-moderation-latest" } }));
vi.mock("../../lib/prisma.js", () => ({ prisma: { communityPost: { findMany: mocks.findMany, updateMany: mocks.updateMany } } }));
vi.mock("../ai/openai.service.js", () => ({ get openAIClient() { return mocks.client; } }));
vi.mock("node-cron", () => ({ default: { schedule: mocks.schedule } }));

const { RECHECK_BATCH, RECHECK_CRON, recheckSkippedPosts, scheduleModerationRecheck } = await import("./community-ai-recheck.js");

const now = new Date("2026-11-29T09:00:00.000Z");
const skippedAt = new Date("2026-11-29T08:00:00.000Z");
const row = (id: string, extra: object = {}) => ({ id, content: `Bài ${id}`, memberRecipe: null, aiReviewSkippedAt: skippedAt, images: [], ...extra });
const CLEAN = { flagged: false, reason: null, skipped: null };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.client = null;
  mocks.updateMany.mockResolvedValue({ count: 1 });
  vi.spyOn(console, "info").mockImplementation(() => undefined);
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});

describe("recheckSkippedPosts (kiểm duyệt lại bài chưa kiểm)", () => {
  it(`lấy tối đa ${RECHECK_BATCH} bài chưa kiểm, cũ nhất trước, bỏ bài đã ẩn và bài đang chờ duyệt`, async () => {
    mocks.findMany.mockResolvedValue([]);
    await recheckSkippedPosts(vi.fn(), true, now);
    expect(RECHECK_BATCH).toBe(20);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { aiReviewSkippedAt: { not: null }, hiddenAt: null, pendingReviewAt: null },
      orderBy: { aiReviewSkippedAt: "asc" },
      take: 20,
    }));
  });

  it("chưa cấu hình OpenAI → không đọc database, không chạy kiểm duyệt", async () => {
    const review = vi.fn();
    await expect(recheckSkippedPosts(review, false, now)).resolves.toEqual({ checked: 0, cleared: 0, flagged: 0, stillSkipped: 0 });
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(review).not.toHaveBeenCalled();
  });

  it("sạch → xóa dấu (chỉ khi bài chưa đổi trong lúc kiểm); nghi vấn → chờ duyệt; lại lỗi → giữ dấu", async () => {
    mocks.findMany.mockResolvedValue([
      row("sach", { memberRecipe: { name: "Gỏi cuốn", servings: 2, minutes: 20, ingredients: [{ name: "Bánh tráng", quantity: "10", unit: "cái" }], steps: ["Cuốn"] } }),
      row("nghi-van", { images: [{ url: "https://img/a.jpg" }] }),
      row("loi"),
    ]);
    const review = vi.fn()
      .mockResolvedValueOnce(CLEAN)
      .mockResolvedValueOnce({ flagged: true, reason: "Nội dung nhạy cảm (bạo lực)", skipped: null })
      .mockResolvedValueOnce({ flagged: false, reason: null, skipped: "QUA_GIO" });
    const summary = await recheckSkippedPosts(review, true, now);
    expect(summary).toEqual({ checked: 3, cleared: 1, flagged: 1, stillSkipped: 1 });
    expect(review.mock.calls[0][0]).toEqual({ text: "Bài sach\nGỏi cuốn\nBánh tráng\nCuốn", imageUrls: [] }); // cùng chữ như lúc đăng
    expect(review.mock.calls[1][0]).toEqual({ text: "Bài nghi-van", imageUrls: ["https://img/a.jpg"] });
    expect(mocks.updateMany).toHaveBeenCalledTimes(2); // bài lỗi giữ nguyên dấu
    expect(mocks.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: "sach", aiReviewSkippedAt: skippedAt },
      data: { pendingReviewAt: null, aiReviewReason: null, aiReviewSkippedAt: null, aiReviewSkipReason: null },
    });
    expect(mocks.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: "nghi-van", aiReviewSkippedAt: skippedAt },
      data: { pendingReviewAt: now, aiReviewReason: "Nội dung nhạy cảm (bạo lực)", aiReviewSkippedAt: null, aiReviewSkipReason: null },
    });
  });

  it("bài bị sửa trong lúc kiểm (không còn khớp dấu cũ) → không ghi đè, không đếm", async () => {
    mocks.findMany.mockResolvedValue([row("da-sua")]);
    mocks.updateMany.mockResolvedValue({ count: 0 });
    await expect(recheckSkippedPosts(vi.fn().mockResolvedValue(CLEAN), true, now)).resolves.toEqual({ checked: 1, cleared: 0, flagged: 0, stillSkipped: 0 });
  });

  it("nhật ký chỉ ghi số bài, không ghi nội dung bài", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    mocks.findMany.mockResolvedValue([row("a", { content: "Nội dung riêng tư của tác giả" })]);
    await recheckSkippedPosts(vi.fn().mockResolvedValue(CLEAN), true, now);
    expect(info).toHaveBeenCalledTimes(1);
    expect(String(info.mock.calls[0][0])).toContain("1 bài");
    expect(String(info.mock.calls[0][0])).not.toContain("riêng tư");
  });
});

describe("scheduleModerationRecheck", () => {
  it("chưa cấu hình OpenAI → không lên lịch", () => {
    mocks.client = null;
    expect(scheduleModerationRecheck()).toBeNull();
    expect(mocks.schedule).not.toHaveBeenCalled();
  });

  it("đã cấu hình → chạy mỗi 15 phút", () => {
    mocks.client = {};
    mocks.schedule.mockReturnValue({ stop: vi.fn() });
    expect(scheduleModerationRecheck()).not.toBeNull();
    expect(RECHECK_CRON).toBe("*/15 * * * *");
    expect(mocks.schedule).toHaveBeenCalledWith("*/15 * * * *", expect.any(Function), expect.objectContaining({ name: "moderation-recheck" }));
  });
});

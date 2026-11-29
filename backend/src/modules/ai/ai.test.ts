import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { request, testApp } from "../../test/http-test-utils.js";
import aiRoutes from "./ai.routes.js";
import { generatePlanWithAI } from "./ai.service.js";
import { ALLERGY_BLOCKED_ANSWER } from "./chat.service.js";
import { seedRecipesAsRecords } from "../../test/seed-recipes.js";

const mocks = vi.hoisted(() => ({
  secret: "nouri-test-only-secret-at-least-32-characters",
  listHistory: vi.fn(),
  findProfile: vi.fn(),
  listPantry: vi.fn(),
  findPlan: vi.fn(),
  listRecipes: vi.fn(),
  createMessages: vi.fn(),
  countMessages: vi.fn(),
  requestMealPlan: vi.fn(),
  requestNutritionAnswer: vi.fn(),
  isAIConfigured: vi.fn(),
}));

vi.mock("../../config/env.js", () => ({ env: { JWT_SECRET: mocks.secret, AI_CHAT_DAILY_LIMIT: 3 } }));
vi.mock("../../services/receipt/ocr-providers.js", () => ({
  receiptProviderOptions: () => [{ id: "tesseract", available: true, reason: null }, { id: "openai", available: false, reason: "Cần key" }],
  defaultReceiptProvider: () => "tesseract",
}));
vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    chatMessage: { findMany: mocks.listHistory, createMany: mocks.createMessages, count: mocks.countMessages },
    nutritionProfile: { findUnique: mocks.findProfile },
    pantryItem: { findMany: mocks.listPantry },
    mealPlan: { findFirst: mocks.findPlan },
    recipe: { findMany: mocks.listRecipes },
  },
}));
vi.mock("./openai.service.js", () => ({
  requestMealPlan: mocks.requestMealPlan,
  requestNutritionAnswer: mocks.requestNutritionAnswer,
  isAIConfigured: mocks.isAIConfigured,
}));

const app = testApp("/api/ai", aiRoutes);
const userId = "user-a";
const token = () => `Bearer ${jwt.sign({ sub: userId, email: "demo@nouri.vn" }, mocks.secret)}`;
const messages = [
  { id: "message-a", userId, role: "user", content: "Tôi nên ăn gì?", createdAt: new Date("2026-09-15T08:00:00.000Z") },
  { id: "message-b", userId, role: "assistant", content: "Bạn có thể ăn ức gà.", createdAt: new Date("2026-09-15T08:00:01.000Z") },
];
const profile = { userId, dietType: "BALANCED", allergies: ["Tôm"] };
const pantry = [{ name: "Ức gà", quantity: 500, unit: "G", expiryDate: null }];

beforeEach(() => {
  vi.resetAllMocks();
  mocks.listHistory.mockResolvedValue(messages);
  mocks.findProfile.mockResolvedValue(profile);
  mocks.listPantry.mockResolvedValue(pantry);
  mocks.findPlan.mockResolvedValue(null);
  mocks.listRecipes.mockResolvedValue(seedRecipesAsRecords());
  mocks.createMessages.mockResolvedValue({ count: 2 });
  mocks.requestNutritionAnswer.mockResolvedValue("Bạn có thể ăn ức gà.");
  mocks.requestMealPlan.mockResolvedValue({ summary: "Kế hoạch", days: [] });
  mocks.isAIConfigured.mockReturnValue(true);
  mocks.countMessages.mockResolvedValue(0);
});

afterEach(() => vi.restoreAllMocks());

describe("AI chat HTTP contract (no database or OpenAI request)", () => {
  it("lists the authenticated user's latest 50 messages; assistant messages carry allergy warnings from the current profile", async () => {
    const shrimp = { id: "message-c", userId, role: "assistant", content: "Thử món tôm rang me.", createdAt: new Date("2026-09-15T08:01:00.000Z") };
    mocks.listHistory.mockResolvedValue([...messages, shrimp]);
    const response = await request(app, "/api/ai/history?userId=user-b", { token: token() });
    expect(response.status).toBe(200);
    expect(response.body.map((item: { id: string; allergyWarnings: string[] }) => [item.id, item.allergyWarnings])).toEqual([
      ["message-a", []], ["message-b", []], ["message-c", ["tôm"]],
    ]);
    expect(mocks.listHistory).toHaveBeenCalledWith({ where: { userId }, orderBy: { createdAt: "asc" }, take: 50 });
  });

  it("builds chat context (profile, safety, pantry with expiring-soon items, meal plan) and sends the last turns as history", async () => {
    const now = Date.now();
    mocks.listPantry.mockResolvedValue([
      { name: "Ức gà", quantity: 500, unit: "G", expiryDate: null },
      { name: "Đậu hũ", quantity: 2, unit: "PACKAGE", expiryDate: new Date(now + 86_400_000) },
    ]);
    const response = await request(app, "/api/ai/chat", {
      method: "POST", token: token(), body: { message: "Tôi nên ăn gì?", userId: "user-b" },
    });
    expect(response).toEqual({ status: 200, body: { answer: "Bạn có thể ăn ức gà.", allergyWarnings: [] } });
    expect(mocks.findProfile).toHaveBeenCalledWith({ where: { userId } });
    expect(mocks.listPantry).toHaveBeenCalledWith({
      where: { userId, quantity: { gt: 0 } },
      select: { name: true, quantity: true, unit: true, expiryDate: true },
    });
    expect(mocks.findPlan).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId, status: "ACTIVE" }) }));
    const [context, question, history] = mocks.requestNutritionAnswer.mock.calls[0];
    expect(context).toMatchObject({
      profile: { dietType: "BALANCED", allergies: ["Tôm"] },
      safety: { avoidForAllergy: expect.arrayContaining(["tôm", "tôm sú", "cua"]), avoidDisliked: [], requiredDiet: null },
      mealPlan: { status: "chưa có thực đơn" },
    });
    expect(context.pantry.items.map((item: { name: string }) => item.name)).toEqual(["Đậu hũ", "Ức gà"]); // hạn gần trước
    expect(context.pantry.expiringSoon).toEqual([{ name: "Đậu hũ", daysLeft: expect.any(Number) }]);
    expect(question).toBe("Tôi nên ăn gì?");
    expect(history).toHaveLength(2);
    expect(mocks.createMessages).toHaveBeenCalledWith({ data: [
      { userId, role: "user", content: "Tôi nên ăn gì?" },
      { userId, role: "assistant", content: "Bạn có thể ăn ức gà." },
    ] });
  });

  it("sends the user's safety-filtered recipe library (visible recipes only; name, meals, kcal)", async () => {
    mocks.findProfile.mockResolvedValue({ ...profile, allergies: ["Cá"] });
    await request(app, "/api/ai/chat", { method: "POST", token: token(), body: { message: "Gợi ý bữa trưa" } });
    expect(mocks.listRecipes).toHaveBeenCalledWith(expect.objectContaining({ where: { hiddenAt: null, deletedAt: null } }));
    const [context] = mocks.requestNutritionAnswer.mock.calls[0];
    expect(context.library.length).toBeGreaterThan(0);
    expect(context.library.map((item: { name: string }) => item.name)).not.toContain("Canh chua cá lóc (kèm cơm)");
    expect(Object.keys(context.library[0]).sort()).toEqual(["kcal", "meals", "name"]);
  });

  it("no OpenAI key → 503 AI_NOT_CONFIGURED, nothing stored, OpenAI not called", async () => {
    mocks.isAIConfigured.mockReturnValue(false);
    const response = await request(app, "/api/ai/chat", { method: "POST", token: token(), body: { message: "Gợi ý bữa tối" } });
    expect(response.status).toBe(503);
    expect(response.body.details).toEqual({ code: "AI_NOT_CONFIGURED" });
    expect(mocks.requestNutritionAnswer).not.toHaveBeenCalled();
    expect(mocks.createMessages).not.toHaveBeenCalled();
  });

  it("daily limit reached → friendly 429, counted from 00:00 Vietnam time, OpenAI not called", async () => {
    mocks.countMessages.mockResolvedValue(3);
    const response = await request(app, "/api/ai/chat", { method: "POST", token: token(), body: { message: "Câu hỏi" } });
    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ message: expect.stringContaining("3 câu"), details: { code: "AI_CHAT_LIMIT" } });
    const where = mocks.countMessages.mock.calls[0][0].where;
    expect(where).toMatchObject({ userId, role: "user" });
    expect(new Date(where.createdAt.gte).getUTCHours()).toBe(17);
    expect(mocks.requestNutritionAnswer).not.toHaveBeenCalled();
  });

  it.each([
    ["GET", "/api/ai/history", undefined],
    ["POST", "/api/ai/chat", { message: "Câu hỏi" }],
    ["GET", "/api/ai/status", undefined],
  ])("requires authentication for %s %s", async (method, path, body) => {
    expect(await request(app, path, { method, body })).toEqual({
      status: 401, body: { message: "Bạn cần đăng nhập để tiếp tục." },
    });
    expect(mocks.listHistory).not.toHaveBeenCalled();
    expect(mocks.requestNutritionAnswer).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { message: "" },
    { message: "a" },
    { message: "a".repeat(1001) },
    { message: 123 },
  ])("rejects invalid chat body %#", async (body) => {
    const response = await request(app, "/api/ai/chat", { method: "POST", token: token(), body });
    expect(response.status).toBe(422);
    expect(response.body.message).toBe("Dữ liệu gửi lên chưa hợp lệ.");
    expect(mocks.requestNutritionAnswer).not.toHaveBeenCalled();
  });

  it("uses the shared 500 response when history loading fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.listHistory.mockRejectedValue(new Error("database unavailable"));
    expect(await request(app, "/api/ai/history", { token: token() })).toEqual({
      status: 500, body: { message: "Máy chủ gặp lỗi. Vui lòng thử lại." },
    });
    expect(consoleError).toHaveBeenCalledWith(expect.any(Error));
  });

  it("OpenAI error → 503 AI_UNAVAILABLE and no partial history stored", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.requestNutritionAnswer.mockRejectedValue(new Error("OpenAI unavailable"));
    const response = await request(app, "/api/ai/chat", { method: "POST", token: token(), body: { message: "Tôi nên ăn gì?" } });
    expect(response.status).toBe(503);
    expect(response.body.details).toEqual({ code: "AI_UNAVAILABLE" });
    expect(mocks.createMessages).not.toHaveBeenCalled();
  });
});

describe("AI status", () => {
  it.each([true, false])("reports only whether OpenAI is configured (%s), never the key", async (available) => {
    mocks.isAIConfigured.mockReturnValue(available);
    expect(await request(app, "/api/ai/status", { token: token() })).toEqual({
      status: 200, body: { available, receiptScan: { auto: "tesseract", openai: false, tesseract: true } },
    });
  });
});

describe("Meal Plan AI compatibility", () => {
  it("keeps generatePlanWithAI(context) forwarding the same value", async () => {
    const context = { mealsPerDay: 3 };
    await expect(generatePlanWithAI(context)).resolves.toEqual({ summary: "Kế hoạch", days: [] });
    expect(mocks.requestMealPlan).toHaveBeenCalledWith(context);
  });
});

// Lọc dị ứng cho câu trả lời: cùng hàm so khớp của bộ lọc an toàn; vi phạm → gọi lại MỘT lần; vẫn vi phạm/lỗi → câu cố định.
describe("Hỏi Nouri: chặn câu trả lời có thành phần dị ứng", () => {
  const fishAllergy = { ...profile, allergies: ["Cá"] };
  const ask = () => request(app, "/api/ai/chat", { method: "POST", token: token(), body: { message: "Gợi ý món canh" } });
  beforeEach(() => mocks.findProfile.mockResolvedValue(fishAllergy));

  it("câu trả lời có \"nước mắm\" (dị ứng Cá) → gọi lại một lần; lần hai sạch → trả lần hai, chỉ lưu lần hai", async () => {
    mocks.requestNutritionAnswer
      .mockResolvedValueOnce("Canh bí đỏ, nêm thêm nước mắm cho đậm.")
      .mockResolvedValueOnce("Canh bí đỏ, nêm muối và tiêu.");
    const response = await ask();
    expect(response).toEqual({ status: 200, body: { answer: "Canh bí đỏ, nêm muối và tiêu.", allergyWarnings: [] } });
    expect(mocks.requestNutritionAnswer).toHaveBeenCalledTimes(2);
    const [firstContext, , firstHistory] = mocks.requestNutritionAnswer.mock.calls[0];
    const [retryContext, retryQuestion, retryHistory, correction] = mocks.requestNutritionAnswer.mock.calls[1];
    expect(retryContext).toBe(firstContext);
    expect(retryHistory).toBe(firstHistory);
    expect(retryQuestion).toBe("Gợi ý món canh");
    expect(correction).toEqual({ previousAnswer: "Canh bí đỏ, nêm thêm nước mắm cho đậm.", allergyTerms: ["nước mắm"] });
    expect(mocks.createMessages).toHaveBeenCalledWith({ data: [
      { userId, role: "user", content: "Gợi ý món canh" },
      { userId, role: "assistant", content: "Canh bí đỏ, nêm muối và tiêu." },
    ] });
    expect(mocks.countMessages).toHaveBeenCalledTimes(1); // lần gọi lại không tính thêm vào giới hạn câu hỏi/ngày
  });

  it("lần hai vẫn vi phạm → câu cố định, lưu câu cố định thay câu bị chặn, ghi nhật ký không kèm hồ sơ", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.requestNutritionAnswer.mockResolvedValue("Canh chua cá lóc nêm nước mắm.");
    const response = await ask();
    expect(response).toEqual({ status: 200, body: { answer: ALLERGY_BLOCKED_ANSWER, allergyWarnings: [] } });
    expect(ALLERGY_BLOCKED_ANSWER).toBe(
      "Mình chưa tạo được công thức an toàn với hồ sơ dị ứng của bạn. Bạn có thể xem gợi ý món đã được lọc ở mục Gợi ý cho bạn.",
    );
    expect(mocks.requestNutritionAnswer).toHaveBeenCalledTimes(2);
    expect(mocks.createMessages.mock.calls[0][0].data[1]).toEqual({ userId, role: "assistant", content: ALLERGY_BLOCKED_ANSWER });
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = String(warn.mock.calls[0][0]);
    for (const secret of ["Cá", "cá", "nước mắm", "Canh chua"]) expect(logged).not.toContain(secret);
  });

  it("lần gọi lại lỗi/quá giờ → câu cố định (không 503)", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mocks.requestNutritionAnswer
      .mockResolvedValueOnce("Nêm nước mắm.")
      .mockRejectedValueOnce(Object.assign(new Error("Request timed out."), { name: "APIConnectionTimeoutError" }));
    const response = await ask();
    expect(response).toEqual({ status: 200, body: { answer: ALLERGY_BLOCKED_ANSWER, allergyWarnings: [] } });
  });

  it("câu trả lời sạch → không gọi lại", async () => {
    mocks.requestNutritionAnswer.mockResolvedValue("Thử canh bí đỏ nấu đậu hũ.");
    mocks.findProfile.mockResolvedValue({ ...profile, allergies: ["Đậu phộng"] });
    const response = await ask();
    expect(response.status).toBe(200);
    expect(mocks.requestNutritionAnswer).toHaveBeenCalledTimes(1);
    expect(response.body.answer).toContain("đậu hũ");
  });
});

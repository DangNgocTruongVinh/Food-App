import { env } from "../../config/env.js";
import { prisma } from "../../lib/prisma.js";
import { visibleRecipeWhere } from "../../services/recipe-visibility.js";
import { HttpError } from "../../utils/http-error.js";
import { vietnamDateKey, vietnamDayStart, vietnamToday } from "../../utils/vietnam-date.js";
import { answerNutritionQuestion, getAIStatus } from "./ai.service.js";
import {
  answerAllergyWarnings, CHAT_HISTORY_TURNS, CHAT_PLAN_DAYS, chatHistoryTurns, chatLibraryContext, chatMealPlanContext, chatPantryContext,
  chatProfileContext, chatSafetyContext,
} from "./chat-context.js";

// Hỏi Nouri: không có key hoặc OpenAI lỗi → 503 kèm code để khung chat gợi ý "Gợi ý cho bạn" / "Nấu gì từ kho?"; không lưu tin.
export const AI_NOT_CONFIGURED = "Trợ lý AI chưa được bật trên máy chủ (chưa có OPENAI_API_KEY).";
export const AI_UNAVAILABLE = "Trợ lý AI đang gặp sự cố, vui lòng thử lại sau ít phút.";
/** Câu trả lời thay thế khi câu trả lời của AI vẫn có thành phần dị ứng sau một lần gọi lại (lưu vào lịch sử thay câu bị chặn). */
export const ALLERGY_BLOCKED_ANSWER =
  "Mình chưa tạo được công thức an toàn với hồ sơ dị ứng của bạn. Bạn có thể xem gợi ý món đã được lọc ở mục Gợi ý cho bạn.";

async function profileAllergies(userId: string) {
  const profile = await prisma.nutritionProfile.findUnique({ where: { userId }, select: { allergies: true } });
  return profile?.allergies ?? [];
}

/** 50 tin gần nhất (cũ → mới); tin của trợ lý kèm allergyWarnings theo dị ứng hiện tại trong hồ sơ. */
export async function listChatHistory(userId: string) {
  const [messages, allergies] = await Promise.all([
    prisma.chatMessage.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, take: 50 }),
    profileAllergies(userId),
  ]);
  return messages.map((message) => ({
    ...message, allergyWarnings: message.role === "assistant" ? answerAllergyWarnings(message.content, allergies) : [],
  }));
}

/**
 * Lọc dị ứng cho câu trả lời: cùng hàm mở rộng và so khớp của bộ lọc an toàn (answerAllergyWarnings = expandRestrictedTerms +
 * findRestrictedTerms). Có vi phạm thì gọi lại OpenAI MỘT lần (không tính vào giới hạn câu hỏi/ngày); lần hai vẫn vi phạm,
 * lỗi hoặc quá giờ → câu cố định ALLERGY_BLOCKED_ANSWER. Chỉ dị ứng; món không thích và chế độ ăn giữ cách xử lý cũ.
 */
async function withoutAllergens(answer: string, allergies: string[], retry: (allergyTerms: string[]) => Promise<string>) {
  const terms = answerAllergyWarnings(answer, allergies);
  if (!terms.length) return answer;
  let reason: string;
  try {
    const second = await retry(terms);
    if (!answerAllergyWarnings(second, allergies).length) return second;
    reason = "lần gọi lại vẫn có thành phần dị ứng";
  } catch (error) {
    reason = `lần gọi lại lỗi (${error instanceof Error ? error.name : "không rõ"})`;
  }
  // Không ghi hồ sơ, thành phần dị ứng hay nội dung câu trả lời vào nhật ký.
  console.warn(`Hỏi Nouri: đã chặn câu trả lời có thành phần dị ứng: ${reason}.`);
  return ALLERGY_BLOCKED_ANSWER;
}

/** Thực đơn đang áp dụng còn ngày từ hôm nay (giờ Việt Nam): chỉ lấy tên món, bữa, calo, đã ăn. */
function findActivePlanForChat(userId: string, now: Date) {
  const today = new Date(`${vietnamDateKey(now)}T00:00:00.000Z`);
  return prisma.mealPlan.findFirst({
    where: { userId, status: "ACTIVE", endDate: { gte: today } },
    orderBy: { startDate: "asc" },
    select: {
      name: true,
      days: {
        where: { date: { gte: today } },
        orderBy: { date: "asc" },
        take: CHAT_PLAN_DAYS,
        select: {
          date: true,
          items: { select: { mealType: true, calories: true, completed: true, recipe: { select: { name: true } } } },
        },
      },
    },
  });
}

/** Số câu hỏi đã gửi hôm nay (từ 00:00 giờ Việt Nam). */
function countQuestionsToday(userId: string, now: Date) {
  const dayStart = vietnamDayStart(now);
  return prisma.chatMessage.count({ where: { userId, role: "user", createdAt: { gte: dayStart } } });
}

export async function sendChatMessage(userId: string, message: string, now = new Date()) {
  if (!getAIStatus().available) throw new HttpError(503, AI_NOT_CONFIGURED, { code: "AI_NOT_CONFIGURED" });
  const limit = env.AI_CHAT_DAILY_LIMIT;
  if (await countQuestionsToday(userId, now) >= limit) {
    throw new HttpError(429, `Hôm nay bạn đã hỏi Nouri ${limit} câu, mức tối đa mỗi ngày. Hẹn bạn ngày mai nhé!`, { code: "AI_CHAT_LIMIT" });
  }
  const [profile, pantry, activePlan, recent, recipes] = await Promise.all([
    prisma.nutritionProfile.findUnique({ where: { userId } }),
    prisma.pantryItem.findMany({
      where: { userId, quantity: { gt: 0 } },
      select: { name: true, quantity: true, unit: true, expiryDate: true },
    }),
    findActivePlanForChat(userId, now),
    prisma.chatMessage.findMany({
      where: { userId }, orderBy: { createdAt: "desc" }, take: CHAT_HISTORY_TURNS, select: { role: true, content: true },
    }),
    // Thư viện để lọc an toàn (nguyên liệu chỉ dùng để lọc, không gửi cho OpenAI).
    prisma.recipe.findMany({
      where: visibleRecipeWhere,
      select: {
        name: true, calories: true, mealTypes: true, dietTags: true, hiddenAt: true, deletedAt: true, ingredients: { select: { name: true } },
      },
    }),
  ]);
  const context = {
    profile: chatProfileContext(profile),
    safety: chatSafetyContext(profile),
    pantry: chatPantryContext(pantry, now),
    mealPlan: chatMealPlanContext(activePlan, profile?.dailyCalorieTarget, now),
    library: chatLibraryContext(recipes, profile),
  };
  const history = chatHistoryTurns(recent.reverse());
  let first: string;
  try {
    first = await answerNutritionQuestion(context, message, history);
  } catch (error) {
    console.error("Hỏi Nouri: OpenAI lỗi:", error instanceof Error ? error.message : error);
    throw new HttpError(503, AI_UNAVAILABLE, { code: "AI_UNAVAILABLE" });
  }
  const answer = await withoutAllergens(first, profile?.allergies ?? [], (allergyTerms) =>
    answerNutritionQuestion(context, message, history, { previousAnswer: first, allergyTerms }));
  await prisma.chatMessage.createMany({ data: [
    { userId, role: "user", content: message },
    { userId, role: "assistant", content: answer },
  ] });
  return { answer, allergyWarnings: answerAllergyWarnings(answer, profile?.allergies ?? []) };
}

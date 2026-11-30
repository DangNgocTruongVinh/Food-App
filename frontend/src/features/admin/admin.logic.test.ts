import { describe, expect, it, vi } from "vitest";
import { api } from "../../api/client";
import { createAdminRecipe, deleteAdminRecipe, listAdminRecipes, setAdminRecipeVisibility, uploadAdminRecipeImage, type AdminRecipeDetail } from "./admin.api";
import {
  deleteRecipeConfirmText, emptyIngredient, emptyRecipeForm, hasRecipeErrors, moveRow, recipeImageError, toRecipeForm, toRecipeInput, usageText,
  validateRecipeForm, violationsByRow, type RecipeFormValues,
} from "./admin-recipes.logic";
import { hasWeeklyActivity, statsCards, weekLabel } from "./admin-stats.logic";
import { AI_REVIEW_SKIP_LABELS, AUDIT_ACTION_LABELS, auditDetails, postVisibilityConfirmText } from "./admin-people.logic";

const detail: AdminRecipeDetail = {
  id: "recipe-a", slug: "dau-hu-sot", name: "Đậu hũ sốt", description: "Món chay", instructions: ["Chiên đậu", "Rưới sốt"],
  prepMinutes: 10, cookMinutes: 15, servings: 2, calories: 320, proteinG: 18, carbsG: 20, fatG: 12, fiberG: 3, cuisine: "Việt Nam",
  dietTags: ["VEGETARIAN", "VEGAN"], mealTypes: ["LUNCH"], imageUrl: null, hidden: false, usage: { mealPlanItems: 0, posts: 0 },
  ingredients: [{ id: "i1", name: "Đậu hũ", quantity: 200, unit: "G", optional: false }],
};
const validForm = (): RecipeFormValues => toRecipeForm(detail);

describe("Admin recipe form", () => {
  it("round-trips a recipe to the API payload without row keys", () => {
    const input = toRecipeInput(validForm());
    expect(input).toEqual({
      name: "Đậu hũ sốt", description: "Món chay", cuisine: "Việt Nam", instructions: ["Chiên đậu", "Rưới sốt"], prepMinutes: 10,
      cookMinutes: 15, servings: 2, calories: 320, proteinG: 18, carbsG: 20, fatG: 12, fiberG: 3, dietTags: ["VEGETARIAN", "VEGAN"],
      mealTypes: ["LUNCH"], imageUrl: null, ingredients: [{ name: "Đậu hũ", quantity: 200, unit: "G", optional: false }],
    });
    expect(hasRecipeErrors(validateRecipeForm(validForm()))).toBe(false);
  });

  it("mirrors the backend Zod limits, per field and per row", () => {
    const form = emptyRecipeForm();
    const butter = { ...emptyIngredient(), name: " Bơ ", quantity: "0" };
    const errors = validateRecipeForm({ ...form, name: "A", servings: "13", prepMinutes: "1.5", calories: "", dietTags: [], ingredients: [butter], steps: [{ key: "s", text: " " }] });
    expect(errors.fields).toMatchObject({
      name: "Nhập tên món ít nhất 2 ký tự.",
      description: "Nhập mô tả.",
      servings: "Nhập số nguyên từ 1 đến 12.",
      prepMinutes: "Nhập số nguyên từ 0 đến 600.",
      calories: "Nhập số nguyên từ 0 đến 5.000.",
      dietTags: "Chọn ít nhất một nhãn chế độ ăn.",
      mealTypes: "Chọn ít nhất một bữa.",
    });
    expect(errors.ingredients[butter.key]).toEqual({ name: "Ghi rõ \"Quả bơ\" hoặc \"Bơ lạt\".", quantity: "Nhập số lượng lớn hơn 0, tối đa 100.000." });
    expect(errors.steps.s).toBe("Nhập bước 1.");
    expect(validateRecipeForm({ ...validForm(), ingredients: [] }).fields.ingredients).toBe("Thêm ít nhất một nguyên liệu.");
  });

  it("puts the backend 422 diet violation on the offending ingredient row", () => {
    const form = validForm();
    const egg = { ...emptyIngredient(), name: "Trứng gà", quantity: "2", unit: "ITEM" as const };
    const rows = [...form.ingredients, egg];
    expect(violationsByRow([{ ingredient: "Trứng gà", terms: ["trứng"], dietTag: "VEGAN" }], rows)).toEqual({
      [egg.key]: "Có \"trứng\" nên không hợp với nhãn Thuần chay. Bỏ nguyên liệu này hoặc bỏ nhãn Thuần chay.",
    });
  });

  it("moves rows up and down within bounds", () => {
    expect(moveRow(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveRow(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });

  it("hộp xác nhận nói rõ xóa hẳn (chưa dùng) hay xóa mềm (đang được dùng)", () => {
    expect(usageText({ mealPlanItems: 0, posts: 0 })).toBe("Chưa dùng");
    const hard = deleteRecipeConfirmText({ name: "Phở bò", usage: { mealPlanItems: 0, posts: 0 } });
    expect(hard.title).toBe("Xóa hẳn “Phở bò”?");
    expect(hard.description).toContain("xóa hẳn cả nguyên liệu, các bước và ảnh");
    const soft = deleteRecipeConfirmText({ name: "Phở bò", usage: { mealPlanItems: 3, posts: 1 } });
    expect(soft.title).toBe("Xóa “Phở bò” (xóa mềm)?");
    expect(soft.description).toContain("Món đang có trong 3 bữa trong thực đơn, 1 bài viết nên sẽ được xóa mềm");
    expect(soft.description).toContain("Món đã bị xóa");
  });

  it("checks recipe images before upload", () => {
    expect(recipeImageError({ name: "a.jpg", type: "image/jpeg", size: 1024 })).toBeNull();
    expect(recipeImageError({ name: "a.gif", type: "image/gif", size: 1024 })).toBe("\"a.gif\" không phải ảnh JPG, PNG hoặc WEBP.");
    expect(recipeImageError({ name: "b.png", type: "image/png", size: 6 * 1024 * 1024 })).toBe("\"b.png\" vượt quá 5 MB. Chọn ảnh nhỏ hơn.");
  });
});

describe("Admin stats", () => {
  it("captions the totals with real numbers", () => {
    const cards = statsCards({ users: 12, lockedUsers: 1, mealPlans: 30, posts: 4, recipes: 33, hiddenRecipes: 0 });
    expect(cards.map((card) => [card.value, card.note])).toEqual([
      ["12", "Trong đó 1 bị khóa"], ["30", "Mọi trạng thái: nháp, đang áp dụng, đã xong"], ["4", "Trong cộng đồng"], ["33", "Tất cả đang hiện"],
    ]);
  });
  it("labels weeks dd/MM and detects empty series", () => {
    expect(weekLabel("2026-11-02")).toBe("02/11");
    expect(hasWeeklyActivity([{ weekStart: "2026-11-02", users: 0, mealPlans: 0, posts: 0 }])).toBe(false);
  });
});

describe("Admin API adapters (no network)", () => {
  it("uses the existing admin endpoints", async () => {
    const adapter = vi.fn(async (config) => ({ config, data: {}, status: 200, statusText: "OK", headers: {} }));
    const original = api.defaults.adapter;
    api.defaults.adapter = adapter;
    await listAdminRecipes({ search: "  ", status: "hidden", page: 2, pageSize: 20 });
    await createAdminRecipe(toRecipeInput(validForm()));
    await setAdminRecipeVisibility({ id: "recipe-a", hidden: true });
    await uploadAdminRecipeImage({ id: "recipe-a", file: new File(["x"], "a.jpg", { type: "image/jpeg" }) });
    await deleteAdminRecipe("recipe-a");
    api.defaults.adapter = original;
    const calls = adapter.mock.calls.map(([config]) => [config.method, config.url]);
    expect(calls).toEqual([
      ["get", "/admin/recipes"], ["post", "/admin/recipes"], ["patch", "/admin/recipes/recipe-a/visibility"],
      ["put", "/admin/recipes/recipe-a/image"], ["delete", "/admin/recipes/recipe-a"],
    ]);
    expect(adapter.mock.calls[0][0].params).toEqual({ search: undefined, status: "hidden", page: 2, pageSize: 20 });
    expect(adapter.mock.calls[3][0].data).toBeInstanceOf(FormData);
  });
});

describe("Admin people, moderation and audit logic", () => {
  it("formats Vietnam time regardless of the machine time zone", async () => {
    const { vietnamTime, vietnamDate } = await import("./admin-people.logic");
    expect(vietnamTime("2026-11-02T17:05:00.000Z")).toBe("00:05, 03/11/2026");
    expect(vietnamDate("2026-11-02T17:05:00.000Z")).toBe("03/11/2026");
  });

  it("hides lock for oneself and other admins, and explains locking", async () => {
    const { lockBlockedReason, lockConfirm } = await import("./admin-people.logic");
    expect(lockBlockedReason({ id: "me", role: "ADMIN" }, "me")).toBe("Tài khoản của bạn: không tự khóa được.");
    expect(lockBlockedReason({ id: "a2", role: "ADMIN" }, "me")).toBe("Tài khoản quản trị viên: không khóa được quản trị viên khác.");
    expect(lockBlockedReason({ id: "u", role: "USER" }, "me")).toBeNull();
    const lock = lockConfirm({ name: "Minh Anh", email: "demo@nouri.vn", locked: false });
    expect(lock.title).toBe("Khóa demo@nouri.vn?");
    expect(lock.description).toContain("bị đăng xuất");
    expect(lockConfirm({ name: "Minh Anh", email: "demo@nouri.vn", locked: true }).confirmLabel).toBe("Mở khóa tài khoản");
  });

  it("says what deleting a post or a comment removes", async () => {
    const { deletePostConfirmText, deleteCommentConfirmText } = await import("./admin-people.logic");
    const author = { id: "u", name: "Minh Anh", email: "demo@nouri.vn" };
    expect(deletePostConfirmText({ author, images: [{ url: "a", position: 0 }], commentCount: 2, likeCount: 3 }).description)
      .toBe("Bài của demo@nouri.vn bị xóa cùng 1 ảnh (xóa cả trên Cloudinary), 2 bình luận, 3 lượt thích và các thông báo liên quan. Không hoàn tác được.");
    expect(deleteCommentConfirmText({ author }).title).toBe("Xóa bình luận của Minh Anh?");
  });

  it("describes audit rows in plain Vietnamese and links only existing targets", async () => {
    const { AUDIT_ACTION_LABELS, auditDetails, auditTarget, auditTargetLink } = await import("./admin-people.logic");
    expect(AUDIT_ACTION_LABELS.RECIPE_HIDE).toBe("Ẩn món");
    expect(AUDIT_ACTION_LABELS.USER_LOCK).toBe("Khóa tài khoản");
    expect(auditTarget({ targetType: "COMMUNITY_POST", targetLabel: "demo@nouri.vn" })).toBe("Bài viết của demo@nouri.vn");
    expect(auditDetails({ action: "RECIPE_UPDATE", details: { changedFields: ["calories", "ingredients"] } })).toBe("Đổi calo, nguyên liệu");
    expect(auditDetails({ action: "POST_DELETE", details: { imageCount: 1, commentCount: 2, likeCount: 0, hasRecipe: true } }))
      .toBe("1 ảnh, 2 bình luận, 0 lượt thích, có công thức đính kèm");
    const existing = { recipes: new Set(["r1"]), users: new Set(["u1"]) };
    expect(auditTargetLink({ targetType: "RECIPE", targetId: "r1", targetLabel: "Phở bò" }, existing)).toBe("/admin/recipes/r1/edit");
    expect(auditTargetLink({ targetType: "RECIPE", targetId: "gone", targetLabel: "Món cũ" }, existing)).toBeNull();
    expect(auditTargetLink({ targetType: "USER", targetId: "u1", targetLabel: "demo@nouri.vn" }, existing)).toBe("/admin/users?search=demo%40nouri.vn");
    expect(auditTargetLink({ targetType: "COMMUNITY_POST", targetId: "p", targetLabel: "x" }, existing)).toBeNull();
  });
});

describe("moderation: hide/show a post and member-recipe audit entries", () => {
  it("asks before hiding (others stop seeing it) and before showing it again", () => {
    const author = { id: "u", name: "Linh", email: "linh@nouri.vn" };
    expect(postVisibilityConfirmText({ author, hidden: false })).toMatchObject({ title: "Ẩn bài của Linh?", confirmLabel: "Ẩn bài" });
    expect(postVisibilityConfirmText({ author, hidden: true })).toMatchObject({ confirmLabel: "Hiện lại bài" });
  });

  it("labels the new audit actions and names the library recipe made from a post", () => {
    expect([AUDIT_ACTION_LABELS.POST_HIDE, AUDIT_ACTION_LABELS.POST_SHOW, AUDIT_ACTION_LABELS.POST_PROMOTE])
      .toEqual(["Ẩn bài viết", "Hiện lại bài viết", "Chuyển thành công thức"]);
    expect(auditDetails({ action: "POST_PROMOTE", details: { recipeName: "Canh chua tôm" } })).toBe("Thêm vào thư viện: Canh chua tôm");
  });
});

// Bộ lọc "Chưa kiểm" ở trang Kiểm duyệt: mỗi lý do (enum AiReviewSkipReason ở backend) có nhãn tiếng Việt.
describe("AI_REVIEW_SKIP_LABELS", () => {
  it("đủ 4 lý do, nhãn tiếng Việt", () => {
    expect(Object.keys(AI_REVIEW_SKIP_LABELS).sort()).toEqual(["KHONG_CAU_HINH", "LOI", "MOT_PHAN", "QUA_GIO"]);
    expect(AI_REVIEW_SKIP_LABELS.QUA_GIO).toBe("kiểm duyệt AI quá giờ");
    expect(AI_REVIEW_SKIP_LABELS.MOT_PHAN).toContain("liên quan ăn uống");
  });
});

import { api } from "../../api/client";
import type { DietTag, FoodUnit, MealType, MemberRecipe, ReceiptSkipReason, StorageLocation } from "../../types";

export type AdminStats = {
  totals: { users: number; lockedUsers: number; mealPlans: number; posts: number; recipes: number; hiddenRecipes: number };
  weekly: Array<{ weekStart: string; users: number; mealPlans: number; posts: number }>;
  timeZone: string;
};

export type RecipeUsage = { mealPlanItems: number; posts: number };
export type AdminRecipeStatus = "all" | "visible" | "hidden" | "deleted";
export type AdminRecipeListQuery = { search?: string; status: AdminRecipeStatus; page: number; pageSize: number };

export type AdminRecipeSummary = {
  id: string; slug: string; name: string; imageUrl: string | null; calories: number; cuisine: string;
  dietTags: DietTag[]; mealTypes: MealType[]; hidden: boolean; usage: RecipeUsage; createdAt: string; updatedAt: string;
  /** Khác null: món đã xóa mềm (chỉ có ở bộ lọc "Đã xóa"). */
  deletedAt?: string | null;
};
export type AdminRecipeList = { items: AdminRecipeSummary[]; total: number; page: number; pageSize: number };

export type AdminIngredientInput = { name: string; quantity: number; unit: FoodUnit; optional: boolean };
export type AdminRecipeInput = {
  name: string; description: string; instructions: string[]; prepMinutes: number; cookMinutes: number; servings: number;
  calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; cuisine: string;
  dietTags: DietTag[]; mealTypes: MealType[]; imageUrl?: string | null; ingredients: AdminIngredientInput[];
};
export type AdminRecipeDetail = AdminRecipeInput & {
  id: string; slug: string; imageUrl: string | null; hidden: boolean; usage: RecipeUsage;
  ingredients: Array<AdminIngredientInput & { id: string }>;
};

export async function getAdminStats() {
  return (await api.get<AdminStats>("/admin/stats")).data;
}

export async function listAdminRecipes(query: AdminRecipeListQuery) {
  const params = { ...query, search: query.search?.trim() || undefined };
  return (await api.get<AdminRecipeList>("/admin/recipes", { params })).data;
}

export async function getAdminRecipe(id: string) {
  return (await api.get<AdminRecipeDetail>(`/admin/recipes/${id}`)).data;
}

/** sourcePostId: "Chuyển thành công thức" từ công thức tự viết của một bài cộng đồng (backend gắn bài với món mới). */
export async function createAdminRecipe(input: AdminRecipeInput & { sourcePostId?: string }) {
  return (await api.post<AdminRecipeDetail>("/admin/recipes", input)).data;
}

export async function updateAdminRecipe({ id, input }: { id: string; input: AdminRecipeInput }) {
  return (await api.put<AdminRecipeDetail>(`/admin/recipes/${id}`, input)).data;
}

export async function setAdminRecipeVisibility({ id, hidden }: { id: string; hidden: boolean }) {
  return (await api.patch<AdminRecipeDetail>(`/admin/recipes/${id}/visibility`, { hidden })).data;
}

/** Ảnh gửi dạng multipart (trường "image"); backend kiểm tra lại định dạng theo byte đầu file và dung lượng. */
export async function uploadAdminRecipeImage({ id, file }: { id: string; file: File }) {
  const form = new FormData();
  form.append("image", file, file.name);
  return (await api.put<AdminRecipeDetail>(`/admin/recipes/${id}/image`, form)).data;
}

/** mode: "hard" = xóa hẳn (món chưa được dùng), "soft" = xóa mềm (món đang có trong thực đơn/bài viết). */
/** Khôi phục món đã xóa mềm (bộ lọc "Đã xóa"). */
export async function restoreAdminRecipe(id: string) {
  return (await api.post<{ id: string; restored: true }>(`/admin/recipes/${id}/restore`)).data;
}

export async function deleteAdminRecipe(id: string) {
  return (await api.delete<{ id: string; mode: "hard" | "soft" }>(`/admin/recipes/${id}`)).data;
}

// ---------- Người dùng, kiểm duyệt, nhật ký (UI-10) ----------

export type AdminUser = {
  id: string; name: string; email: string; role: "USER" | "ADMIN"; lockedAt: string | null; createdAt: string;
  locked: boolean; postCount: number; mealPlanCount: number;
  /** Tài khoản mẫu minh họa tạo bằng seed (GĐ3b-R4), không tính vào thống kê. */
  isSample?: boolean;
};
export type AdminPage<T> = { items: T[]; total: number; page: number; pageSize: number };

export type ModerationPerson = { id: string; name: string; email: string };
export type ModerationPost = {
  id: string; content: string; createdAt: string; author: ModerationPerson;
  recipe: { id: string; name: string; imageUrl: string | null; calories: number; prepMinutes: number; cookMinutes: number; hidden?: boolean } | null;
  images: Array<{ url: string; position: number }>;
  comments: Array<{ id: string; content: string; createdAt: string; author: ModerationPerson }>;
  likeCount: number; commentCount: number;
  /** Công thức tự viết của thành viên (không phải món trong thư viện). */
  memberRecipe: MemberRecipe | null;
  /** Admin đã ẩn bài. */
  hidden: boolean;
  /** AI đánh dấu, đang chờ Admin duyệt. */
  pendingReview: boolean;
  /** Lý do AI đánh dấu (giữ lại sau khi duyệt). */
  aiReviewReason: string | null;
  /** Khác null: AI chưa kiểm duyệt đủ bài lúc đăng/sửa; tác vụ 15 phút sẽ kiểm lại. */
  aiReviewSkippedAt: string | null;
  aiReviewSkipReason: AiReviewSkipReason | null;
  /** Món trong thư viện đã tạo từ công thức tự viết ("Chuyển thành công thức"). */
  promotedRecipe: { id: string; name: string } | null;
};

export const AUDIT_ACTIONS = [
  "RECIPE_CREATE", "RECIPE_UPDATE", "RECIPE_HIDE", "RECIPE_SHOW", "RECIPE_DELETE", "RECIPE_RESTORE", "RECIPE_IMAGE_REPLACE",
  "USER_LOCK", "USER_UNLOCK", "POST_DELETE", "COMMENT_DELETE", "POST_HIDE", "POST_SHOW", "POST_PROMOTE", "POST_APPROVE",
  "CATALOG_CREATE", "CATALOG_UPDATE",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export type AuditTargetType = "RECIPE" | "USER" | "COMMUNITY_POST" | "COMMUNITY_COMMENT" | "CATALOG";
export type AuditLog = {
  id: string; action: AuditAction; targetType: AuditTargetType; targetId: string; targetLabel: string | null;
  details: Record<string, unknown> | null; createdAt: string; actor: ModerationPerson;
};
export type AuditLogQuery = { action?: AuditAction; actorId?: string; page: number; pageSize: number };

export async function listAdminUsers(query: { search?: string; page: number; pageSize: number }) {
  return (await api.get<AdminPage<AdminUser>>("/admin/users", { params: { ...query, search: query.search?.trim() || undefined } })).data;
}

export async function setAdminUserLock({ id, locked }: { id: string; locked: boolean }) {
  return (await api.patch<{ id: string; lockedAt: string | null; locked: boolean }>(`/admin/users/${id}/lock`, { locked })).data;
}

export type ModerationFilter = "all" | "ai" | "skipped";
/** Vì sao AI chưa kiểm duyệt đủ một bài (enum AiReviewSkipReason ở backend). */
export type AiReviewSkipReason = "KHONG_CAU_HINH" | "LOI" | "QUA_GIO" | "MOT_PHAN";
export type ModerationQuery = { page: number; pageSize: number; filter: ModerationFilter };

export async function listModerationPosts(query: ModerationQuery) {
  return (await api.get<AdminPage<ModerationPost>>("/admin/community/posts", { params: query })).data;
}

export async function getModerationPost(postId: string) {
  return (await api.get<ModerationPost>(`/admin/community/posts/${postId}`)).data;
}

/** Ẩn/hiện bài vi phạm (không xóa); backend ghi nhật ký Admin. */
export async function setModerationPostVisibility({ postId, hidden }: { postId: string; hidden: boolean }) {
  return (await api.patch<ModerationPost>(`/admin/community/posts/${postId}/visibility`, { hidden })).data;
}

/** Bài AI đánh dấu: "approve" cho hiện với mọi người, "hide" ẩn bài; backend ghi nhật ký Admin. */
export async function reviewModerationPost({ postId, decision }: { postId: string; decision: "approve" | "hide" }) {
  return (await api.patch<ModerationPost>(`/admin/community/posts/${postId}/review`, { decision })).data;
}

/** AI ước tính một khẩu phần + tên nguyên liệu chuẩn hóa (theo thứ tự công thức tự viết) cho form "Chuyển thành công thức". */
export type RecipeEstimate = {
  calories: number; proteinG: number; carbsG: number; fatG: number;
  ingredients: Array<{ original: string; name: string; matched: boolean }>;
};

export async function estimatePostRecipe(postId: string) {
  return (await api.post<RecipeEstimate>(`/admin/community/posts/${postId}/recipe-estimate`)).data;
}

export async function moderateDeletePost(postId: string) {
  await api.delete(`/admin/community/posts/${postId}`);
}

export async function moderateDeleteComment(commentId: string) {
  await api.delete(`/admin/community/comments/${commentId}`);
}

export async function listAuditLogs(query: AuditLogQuery) {
  return (await api.get<AdminPage<AuditLog>>("/admin/audit-logs", { params: query })).data;
}

// ---------- Danh mục dữ liệu (dị ứng, nhóm thực phẩm, viết tắt hóa đơn) ----------

export type CatalogKind = "allergen-groups" | "allergen-aliases" | "allergen-terms" | "food-categories" | "food-category-terms"
  | "food-shelf-life-rules" | "receipt-abbreviations" | "receipt-skip-keywords";
export type FoodTextMatch = "PREFIX" | "PREFIX_WORD" | "CONTAINS_WORD";
export type ReceiptKeywordMatch = "WORD" | "PREFIX" | "LINE" | "LINE_SUFFIX";
type CatalogRow = { id: string; sortOrder: number; hiddenAt: string | null };
export type AllergenTermLevel = "CONTAINS" | "MAY_CONTAIN";
export type AdminAllergenGroup = CatalogRow & {
  code: string; label: string; parentId: string | null;
  /** ALLERGEN: nhóm dị ứng; DIET_*: từ kiểm nhãn chay (tab Nhãn chay, audit H1). */
  purpose: "ALLERGEN" | "DIET_MEAT" | "DIET_ANIMAL";
  aliases: Array<CatalogRow & { name: string }>;
  terms: Array<CatalogRow & { name: string; level: AllergenTermLevel; processed: boolean }>;
  exclusions: Array<{ id: string; phrase: string }>;
};
export type AdminFoodCategory = CatalogRow & {
  name: string; defaultStorage: StorageLocation; defaultShelfLifeDays: number | null; isFallback: boolean;
  terms: Array<{ id: string; prefix: string; priority: number; hiddenAt: string | null }>;
  shelfLifeRules: Array<{
    id: string; pattern: string; matchMode: FoodTextMatch; shelfLifeDays: number | null; storage: StorageLocation; priority: number; hiddenAt: string | null;
  }>;
};
export type AdminReceiptAbbreviation = CatalogRow & { abbreviation: string; fullName: string };
export type AdminReceiptSkipKeyword = {
  id: string; reason: ReceiptSkipReason; reasonOrder: number; keyword: string; matchMode: ReceiptKeywordMatch; sortOrder: number; hiddenAt: string | null;
};
export type AdminCatalog = {
  allergenGroups: AdminAllergenGroup[]; foodCategories: AdminFoodCategory[]; receiptAbbreviations: AdminReceiptAbbreviation[];
  receiptSkipKeywords: AdminReceiptSkipKeyword[];
};
export type CatalogSaveInput = { kind: CatalogKind; id?: string; body: Record<string, unknown> };

export async function getAdminCatalog() {
  return (await api.get<AdminCatalog>("/admin/catalog")).data;
}

/** Có id: sửa (PATCH, gồm ẩn/hiện bằng `hidden`); không có: thêm mới (POST). */
export async function saveCatalogEntry({ kind, id, body }: CatalogSaveInput) {
  const path = id ? `/admin/catalog/${kind}/${id}` : `/admin/catalog/${kind}`;
  return (await (id ? api.patch<{ id: string; label: string }>(path, body) : api.post<{ id: string; label: string }>(path, body))).data;
}

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Áp nội dung viết lại (docs/cong-thuc-viet-lai.json: { slug: { description?, instructions? } }) vào DB đang chạy bằng đúng hàm
// sửa công thức của Admin (updateRecipe: kiểm Zod, cùng transaction với nhật ký RECIPE_UPDATE dưới tên Admin đầu tiên).
// Chỉ đổi mô tả và các bước; mọi trường khác gửi lại đúng giá trị đang có trong DB. Món đã khớp thì bỏ qua (chạy lại không ghi thêm).
//
//   npm run apply:recipe-text -w backend -- --dry-run   (in số món sẽ đổi, không ghi DB)
//   npm run apply:recipe-text -w backend                (ghi thật; cần DATABASE_URL, JWT_SECRET, CLOUDINARY_CLOUD_NAME cho ảnh đã tải)

type RecipeText = { description?: string; instructions?: string[] };

const dryRun = process.argv.includes("--dry-run");
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

async function main() {
  const texts = JSON.parse(readFileSync(join(root, "docs/cong-thuc-viet-lai.json"), "utf8")) as Record<string, RecipeText>;
  // Nạp sau khi đọc file: các module dưới đọc env.ts (cần DATABASE_URL, JWT_SECRET).
  const { prisma } = await import("../src/lib/prisma.js");
  const { recipeInputSchema } = await import("../src/modules/admin/admin-recipes.schema.js");
  const { updateRecipe } = await import("../src/modules/recipes/recipe-management.service.js");
  const { loadCatalog } = await import("../src/services/catalog/catalog.service.js");
  await loadCatalog(); // như server khi khởi động: kiểm nhãn chay của updateRecipe cần danh mục đọc từ DB

  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true, email: true } });
  if (!admin) throw new Error("Không có tài khoản Admin để ghi nhật ký (chạy seed với ADMIN_EMAIL, ADMIN_PASSWORD).");

  let changed = 0;
  let unchanged = 0;
  const missing: string[] = [];
  for (const [slug, text] of Object.entries(texts)) {
    const recipe = await prisma.recipe.findFirst({ where: { slug, deletedAt: null }, include: { ingredients: { orderBy: { id: "asc" } } } });
    if (!recipe) {
      missing.push(slug);
      continue;
    }
    const description = text.description ?? recipe.description;
    const instructions = text.instructions ?? recipe.instructions;
    if (description === recipe.description && JSON.stringify(instructions) === JSON.stringify(recipe.instructions)) {
      unchanged += 1;
      continue;
    }
    // Kiểm bằng đúng lược đồ của API Admin (độ dài mô tả/bước, ảnh hợp lệ…) trước cả khi chạy thử.
    const input = recipeInputSchema.parse({
      name: recipe.name, description, instructions, prepMinutes: recipe.prepMinutes, cookMinutes: recipe.cookMinutes,
      servings: recipe.servings, calories: recipe.calories, proteinG: recipe.proteinG, carbsG: recipe.carbsG, fatG: recipe.fatG,
      fiberG: recipe.fiberG, cuisine: recipe.cuisine, dietTags: recipe.dietTags, mealTypes: recipe.mealTypes, imageUrl: recipe.imageUrl,
      ingredients: recipe.ingredients.map(({ name, quantity, unit, optional }) => ({ name, quantity, unit, optional })),
    });
    changed += 1;
    if (dryRun) {
      console.log(`Sẽ đổi ${slug}: ${[text.description !== undefined && "mô tả", text.instructions !== undefined && "các bước"].filter(Boolean).join(", ")}`);
      continue;
    }
    await updateRecipe(admin.id, recipe.id, input);
    console.log(`Đã đổi ${slug}.`);
  }
  if (missing.length) console.warn(`Không có trong DB (bỏ qua): ${missing.join(", ")}`);
  console.log(`${dryRun ? "[Chạy thử] Sẽ đổi" : "Đã đổi"} ${changed} món; ${unchanged} món đã khớp; ${missing.length} món không có.`
    + (dryRun ? "" : ` Nhật ký Admin dưới tên ${admin.email}.`));
  await prisma.$disconnect();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

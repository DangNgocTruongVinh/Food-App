import type { ActivityLevel, DietType, Gender, HealthGoal } from "@prisma/client";
import { writeFileSync } from "node:fs";
import { evalProvenance } from "./eval-provenance.js";
import type { GeneratedPlan } from "../src/modules/ai/ai.service.js";
import { REPEAT_WINDOW_DAYS, scoredPlan } from "../src/modules/meal-plans/meal-plan-scorer.js";
import { buildCollaborativeModel, type CollaborativeModel, NEIGHBORS_K, SHRINKAGE_LAMBDA } from "../src/modules/recommendation/collaborative.js";
import { getFeatureSpace, similarity } from "../src/modules/recommendation/features.js";
import {
  CONTEXT_WEIGHTS, type EngineData, type EngineProfile, type EngineRecipe, POPULARITY_WEIGHT0, runRecommendation,
} from "../src/modules/recommendation/hybrid.js";
import type { Interaction, InteractionKind } from "../src/modules/recommendation/interactions.js";
import { CALORIE_SIGMA, expiringFeature, mealTarget } from "../src/modules/recommendation/knowledge-based.js";
import type { Algorithm } from "../src/modules/recommendation/reasons.js";
import { recipeFit, safeRecipes } from "../src/modules/recommendation/safety.js";
import { filterRecipesForProfile, normalizeFoodText } from "../src/services/dietary.service.js";
import { calculateNutritionTargets } from "../src/services/nutrition.service.js";
import { type ConsumptionPantryItem, planConsumption } from "../src/services/pantry-consumption.js";
import type { FitPantryItem } from "../src/services/recipe-fit.service.js";
import { seedRecipesAsRecords } from "../src/test/seed-recipes.js";
import { useSeedCatalog } from "../src/services/catalog/catalog-build.js";
import { DAY_MS, vietnamToday } from "../src/utils/vietnam-date.js";

// Phân tích độ nhạy và độ lệch chuẩn trên DỮ LIỆU MÔ PHỎNG, chỉ trong bộ nhớ (không đọc/ghi database, không sửa tài liệu).
// Chạy: npx tsx scripts/eval-sensitivity.ts [--out <file.md>]  (mặc định chỉ in ra màn hình).
//
// Phần mô phỏng (người dùng, tương tác, kho, cách chia huấn luyện/kiểm định/kiểm tra, hạt giống) CHÉP NGUYÊN từ
// eval-recommendation.ts và eval-meal-plan.ts. Script tự kiểm: cấu hình đang chạy phải cho đúng số của hai script đó
// (dòng "Kiểm tra khớp eval gốc" trong kết quả). Tham số chỉ được TRUYỀN VÀO HÀM, không sửa hằng số trong mã sản phẩm:
//   λ, k → buildCollaborativeModel(interactions, now, λ, k);  khoảng năng lượng → scoredPlan({ calorieWindow }).
// Các tham số không truyền vào được mà không sửa mã sản phẩm (τ, σ, κ, θ, trọng số f_hạn) bị bỏ qua, ghi rõ ở cuối.

useSeedCatalog();

// ======================= Bộ gợi ý (chép từ eval-recommendation.ts) =======================
const SEED = 20261103;
const SEEDS = [0, 1, 2, 3, 4].map((offset) => SEED + offset);
const USERS = 80;
const DAYS = 28;
const START = Date.UTC(2026, 9, 1);
const TEMPERATURE = 0.7;
const KS = [5, 10] as const;

function rng(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)];
  const shuffle = <T>(items: T[]) => {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return { next, normal, pick, shuffle, int };
}

const recipes = seedRecipesAsRecords() as unknown as EngineRecipe[];
const space = getFeatureSpace(recipes);
const names = (recipe: EngineRecipe) => recipe.ingredients.map((ingredient) => normalizeFoodText(ingredient.name));
const hasAny = (recipe: EngineRecipe, prefixes: string[]) => names(recipe).some((name) => prefixes.some((prefix) => name === prefix || name.startsWith(`${prefix} `)));

type Group = { name: string; dietType: DietType; goal: HealthGoal; cuisines: string[]; affinity: (recipe: EngineRecipe) => number };
const GROUPS: Group[] = [
  { name: "Ăn chay", dietType: "VEGETARIAN", goal: "MAINTAIN", cuisines: ["Việt Nam"],
    affinity: (r) => (hasAny(r, ["đậu hũ", "nấm rơm", "nấm đông cô", "nấm bào ngư"]) ? 0.8 : 0) + (r.dietTags.includes("VEGAN") ? 0.4 : 0) },
  { name: "Mê hải sản", dietType: "BALANCED", goal: "MAINTAIN", cuisines: ["Việt Nam"],
    affinity: (r) => (hasAny(r, ["cá", "tôm"]) ? 1.8 : 0) + (r.cuisine === "Việt Nam" ? 0.3 : 0) },
  { name: "Ít tinh bột", dietType: "LOW_CARB", goal: "LOSE_WEIGHT", cuisines: [],
    affinity: (r) => (r.dietTags.includes("LOW_CARB") ? 1.5 : 0) - r.carbsG / 100 },
  { name: "Món Việt truyền thống", dietType: "BALANCED", goal: "MAINTAIN", cuisines: ["Việt Nam"],
    affinity: (r) => (r.cuisine === "Việt Nam" ? 1.2 : -0.5) + (r.mealTypes.includes("BREAKFAST") ? 0.3 : 0) },
  { name: "Món quốc tế", dietType: "BALANCED", goal: "MAINTAIN", cuisines: ["Ý", "Nhật Bản", "Hàn Quốc", "Thái Lan", "Hy Lạp", "Mỹ"],
    affinity: (r) => (r.cuisine !== "Việt Nam" ? 1.8 : 0) },
  { name: "Tập gym, giàu đạm", dietType: "HIGH_PROTEIN", goal: "BUILD_MUSCLE", cuisines: ["Việt Nam", "Nhật Bản"],
    affinity: (r) => (r.dietTags.includes("HIGH_PROTEIN") ? 1.2 : 0) + r.proteinG / 30 },
];
const ALLERGIES = ["Đậu phộng", "Sữa", "Trứng", "Gluten", "Hải sản"];
const DISLIKES = ["Hành tây", "Nấm"];

type SimUser = {
  id: string; index: number; group: Group; profile: EngineProfile; safe: EngineRecipe[];
  pantry: Array<{ name: string; daysLeft: number }>;
  events: Interaction[]; train: Interaction[]; test: Interaction[]; trainInner: Interaction[]; validation: Interaction[];
};

const allIngredients = [...new Set(recipes.flatMap((recipe) => recipe.ingredients.map((ingredient) => ingredient.name)))];
const kinds: Array<[InteractionKind, number]> = [["EATEN", 0.8], ["LIKED", 0.15], ["POSTED", 0.05]];
const splitLast = (events: Interaction[], share = 0.2) => {
  const count = events.length ? Math.max(1, Math.round(events.length * share)) : 0;
  return { before: events.slice(0, events.length - count), after: events.slice(events.length - count) };
};

function simulate(seed: number): SimUser[] {
  const random = rng(seed);
  const favorites = new Map(GROUPS.map((group) => [group, random.shuffle(safeRecipes(recipes, { dietType: group.dietType, allergies: [], dislikedFoods: [] }))
    .slice(0, 3).map((recipe) => recipe.id)]));
  const pickKind = () => {
    let roll = random.next();
    for (const [kind, share] of kinds) { if ((roll -= share) < 0) return kind; }
    return "EATEN" as const;
  };
  const activity = () => {
    const roll = random.next();
    if (roll < 0.1) return 1;
    if (roll < 0.3) return 2 + Math.floor(random.next() * 6);
    return 10 + Math.floor(random.next() * 31);
  };
  return Array.from({ length: USERS }, (_, index) => {
    const group = GROUPS[index % GROUPS.length];
    const allergies = random.next() < 0.2 ? [random.pick(ALLERGIES.filter((a) => !(group.name === "Mê hải sản" && a === "Hải sản")))] : [];
    const dislikedFoods = random.next() < 0.1 ? [random.pick(DISLIKES)] : [];
    const profile: EngineProfile = {
      dietType: group.dietType, allergies, dislikedFoods, preferredCuisines: group.cuisines, mealsPerDay: 3,
      age: 20 + Math.floor(random.next() * 30), gender: random.pick<Gender>(["MALE", "FEMALE"]), heightCm: 155 + Math.floor(random.next() * 30),
      weightKg: 50 + Math.floor(random.next() * 35), activityLevel: "MODERATE", goal: group.goal,
    };
    const safe = safeRecipes(recipes, profile);
    const noise = new Map(safe.map((recipe) => [recipe.id, 0.6 * random.normal()]));
    const score = (recipe: EngineRecipe) => group.affinity(recipe) + (favorites.get(group)!.includes(recipe.id) ? 2 : 0) + noise.get(recipe.id)!;
    const weights = safe.map((recipe) => Math.exp(score(recipe) / TEMPERATURE));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const sample = () => {
      let roll = random.next() * total;
      for (let i = 0; i < safe.length; i++) { if ((roll -= weights[i]) < 0) return safe[i]; }
      return safe[safe.length - 1];
    };
    const id = `sim-${index + 1}`;
    const events = Array.from({ length: activity() }, () => ({
      userId: id, recipeId: sample().id, kind: pickKind(), at: new Date(START + random.next() * DAYS * DAY_MS), count: 1,
    })).sort((a, b) => a.at.getTime() - b.at.getTime());
    const { before: train, after: test } = splitLast(events);
    const { before: trainInner, after: validation } = train.length >= 2 ? splitLast(train) : { before: [], after: train };
    const pantry = random.shuffle(allIngredients).slice(0, 6).map((name) => ({ name, daysLeft: Math.floor(random.next() * 12) }));
    return { id, index, group, profile, pantry, safe, events, train, test, trainInner, validation };
  });
}

type Method = { name: string; recommend: (user: SimUser, history: Interaction[], model: CollaborativeModel, now: Date, limit: number) => string[] };
const pantryAt = (user: SimUser, now: Date): FitPantryItem[] => {
  const today = vietnamToday(now).getTime();
  return user.pantry.map(({ name, daysLeft }) => ({ name, quantity: 500, unit: "G", expiryDate: new Date(today + daysLeft * DAY_MS) }));
};
const engine = (weights: Record<Algorithm, number>, popularityWeight = 0) => (
  user: SimUser, history: Interaction[], model: CollaborativeModel, now: Date, limit: number,
) => {
  const data: EngineData = {
    userId: user.id, recipes, profile: user.profile, pantry: pantryAt(user, now), interactions: history, model, now,
    today: { calories: 0, proteinG: 0, meals: 0 },
  };
  return runRecommendation(data, { context: "for-you", limit, weights, popularityWeight }).items.map((item) => item.recipe.id);
};
const popularity = (events: Interaction[]) => {
  const counts = new Map<string, number>();
  for (const event of events) counts.set(event.recipeId, (counts.get(event.recipeId) ?? 0) + 1);
  return [...recipes].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.id.localeCompare(b.id)).map((r) => r.id);
};
const baselineMethods = (allTrain: Interaction[], seed: number): Method[] => {
  const popular = popularity(allTrain);
  return [
    { name: "Ngẫu nhiên", recommend: (user, _h, _m, _n, limit) => rng(seed * 1000 + user.index).shuffle(user.safe).slice(0, limit).map((r) => r.id) },
    { name: "Phổ biến nhất", recommend: (user, _h, _m, _n, limit) => popular.filter((id) => user.safe.some((r) => r.id === id)).slice(0, limit) },
    { name: "Phổ biến nhất (không lọc an toàn)", recommend: (_u, _h, _m, _n, limit) => popular.slice(0, limit) },
  ];
};

type Row = Record<string, number>;
const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);
/** Độ lệch chuẩn tổng thể giữa các lần mô phỏng (chia n), cùng công thức với cột "±" của eval-recommendation.ts. */
const std = (values: number[]) => Math.sqrt(mean(values.map((value) => (value - mean(values)) ** 2)));

/** Như evaluate() của eval-recommendation.ts; thêm λ, k của mô hình cộng tác (mặc định = giá trị đang chạy). */
function evaluate(users: SimUser[], method: Method, phase: "test" | "validation", lambda = SHRINKAGE_LAMBDA, k = NEIGHBORS_K) {
  const historyOf = (user: SimUser) => (phase === "test" ? user.train : user.trainInner);
  const targetOf = (user: SimUser) => (phase === "test" ? user.test : user.validation);
  const model = buildCollaborativeModel(users.flatMap(historyOf), new Date(START + DAYS * DAY_MS), lambda, k);
  const evaluated = users.filter((user) => targetOf(user).length);
  const rows = evaluated.map((user) => {
    const history = historyOf(user);
    const now = targetOf(user)[0].at;
    const list = method.recommend(user, history, model, now, 10);
    const relevant = new Set(targetOf(user).map((event) => event.recipeId));
    const seen = new Set(history.map((event) => event.recipeId));
    const fresh = new Set([...relevant].filter((id) => !seen.has(id)));
    const target = mealTarget(user.profile, undefined, { calories: 0, proteinG: 0, meals: 0 });
    const top10 = list.slice(0, 10);
    const pairs: number[] = [];
    for (let i = 0; i < top10.length; i++) {
      for (let j = i + 1; j < top10.length; j++) pairs.push(similarity(space.vectors.get(top10[i])!, space.vectors.get(top10[j])!).score);
    }
    const row: Row = { history: history.length };
    for (const kk of KS) {
      const top = list.slice(0, kk);
      const hits = top.filter((id) => relevant.has(id)).length;
      row[`P@${kk}`] = hits / kk;
      row[`R@${kk}`] = hits / relevant.size;
    }
    row["R@10 mới"] = fresh.size ? top10.filter((id) => fresh.has(id)).length / fresh.size : NaN;
    row.diversity = pairs.length ? 1 - mean(pairs) : 0;
    row.calorie = mean(top10.map((id) => Math.abs(byId.get(id)!.calories - target.calories) / target.calories));
    row.expiring = top10.some((id) => expiringFeature(byId.get(id)!, pantryAt(user, now), now).names.length > 0) ? 1 : 0;
    row.violations = top10.filter((id) => !recipeFit(byId.get(id)!, user.profile).safe).length / Math.max(1, top10.length);
    return { row, top10 };
  });
  const covered = new Set(rows.flatMap((entry) => entry.top10));
  const summary: Row = {};
  for (const key of ["P@5", "R@5", "P@10", "R@10", "diversity", "calorie", "expiring", "violations"]) summary[key] = mean(rows.map((entry) => entry.row[key]));
  summary["R@10 mới"] = mean(rows.map((entry) => entry.row["R@10 mới"]).filter((value) => !Number.isNaN(value)));
  summary.coverage = covered.size / recipes.length;
  return summary;
}

// ======================= Bộ tạo thực đơn (chép từ eval-meal-plan.ts) =======================
const MP_SEEDS = [0, 1, 2, 3, 4].map((offset) => 20261109 + offset);
const MP_USERS = 100;
const MP_START = new Date(Date.UTC(2026, 10, 2));
const mpRecipes = seedRecipesAsRecords();
const mpById = new Map(mpRecipes.map((recipe) => [recipe.id, recipe]));
const ingredientPool = [...new Map(mpRecipes.flatMap((recipe) => recipe.ingredients)
  .map((ingredient) => [normalizeFoodText(ingredient.name), ingredient])).values()];
const DIETS: DietType[] = ["BALANCED", "BALANCED", "VEGETARIAN", "VEGAN", "LOW_CARB", "HIGH_PROTEIN"];
const GOALS: HealthGoal[] = ["LOSE_WEIGHT", "MAINTAIN", "BUILD_MUSCLE"];
const ACTIVITY: ActivityLevel[] = ["SEDENTARY", "LIGHT", "MODERATE", "ACTIVE"];
const CUISINES = ["Việt Nam", "Nhật Bản", "Hàn Quốc", "Ý", "Thái Lan"];
type SimCase = {
  profile: Parameters<typeof scoredPlan>[0]["profile"] & { dietType: DietType; allergies: string[]; dislikedFoods: string[] };
  mealsPerDay: number; dailyTarget: number; pantry: ConsumptionPantryItem[]; history: Interaction[];
};
function simulateMealPlan(seed: number): SimCase[] {
  const random = rng(seed);
  return Array.from({ length: MP_USERS }, (_, index) => {
    const mealsPerDay = random.next() < 0.3 ? 4 : 3;
    const profile = {
      dietType: random.pick(DIETS), allergies: random.next() < 0.2 ? [random.pick(ALLERGIES)] : [],
      dislikedFoods: random.next() < 0.1 ? [random.pick(DISLIKES)] : [], preferredCuisines: random.next() < 0.7 ? [random.pick(CUISINES)] : [],
      mealsPerDay, age: random.int(20, 55), gender: random.pick<Gender>(["MALE", "FEMALE"]), heightCm: random.int(150, 185),
      weightKg: random.int(45, 90), activityLevel: random.pick(ACTIVITY), goal: random.pick(GOALS),
    };
    const dailyTarget = calculateNutritionTargets(profile).calories;
    const pantry = Array.from({ length: 8 }, (_, item) => {
      const ingredient = random.pick(ingredientPool);
      return {
        id: `p-${index}-${item}`, name: ingredient.name, unit: ingredient.unit, quantity: ingredient.quantity * random.int(1, 4),
        expiryDate: random.next() < 0.2 ? null : new Date(MP_START.getTime() + random.int(0, 10) * DAY_MS), createdAt: MP_START,
      };
    });
    const safe = safeRecipes(mpRecipes, profile);
    const history: Interaction[] = Array.from({ length: random.int(0, 25) }, () => ({
      userId: `sim-${index}`, recipeId: random.pick(safe).id, kind: "EATEN" as const, count: 1, at: new Date(MP_START.getTime() - random.int(1, 28) * DAY_MS),
    }));
    return { profile, mealsPerDay, dailyTarget, pantry, history };
  });
}
const finiteMean = (values: number[]) => {
  const finite = values.filter((value) => Number.isFinite(value));
  return finite.reduce((sum, value) => sum + value, 0) / Math.max(1, finite.length);
};
/** Ba chỉ số được yêu cầu, tính như measure() của eval-meal-plan.ts. */
function measurePlan(plan: GeneratedPlan, sim: SimCase) {
  const days = [...plan.days].sort((a, b) => a.dayIndex - b.dayIndex);
  const gaps = days.map((day) => Math.abs(day.meals.reduce((sum, meal) => sum + mpById.get(meal.recipeId)!.calories * meal.servings, 0) - sim.dailyTarget) / sim.dailyTarget);
  const expiring = sim.pantry.filter((item) => item.expiryDate && item.expiryDate.getTime() < MP_START.getTime() + 7 * DAY_MS);
  let pantry = sim.pantry.map((item) => ({ ...item }));
  for (const day of days) {
    const now = new Date(MP_START.getTime() + day.dayIndex * DAY_MS);
    for (const meal of day.meals) {
      const recipe = mpById.get(meal.recipeId)!;
      const after = new Map(planConsumption(recipe.ingredients, meal.servings, recipe.servings, pantry, now)
        .flatMap((line) => line.deductions.map((deduction) => [deduction.pantryItemId, deduction.quantityAfter] as const)));
      pantry = pantry.map((item) => (after.has(item.id) ? { ...item, quantity: after.get(item.id)! } : item));
    }
  }
  const used = expiring.map((item) => 1 - pantry.find((left) => left.id === item.id)!.quantity / item.quantity);
  const meals = days.flatMap((day) => day.meals.map((meal) => ({ ...meal, dayIndex: day.dayIndex })));
  const repeats = meals.filter((meal, index) => meals.slice(0, index)
    .some((other) => other.recipeId === meal.recipeId && meal.dayIndex - other.dayIndex < REPEAT_WINDOW_DAYS)).length;
  return { calorieGap: finiteMean(gaps), expiringUsed: used.length ? finiteMean(used) : NaN, repeats };
}

// ======================= Chạy =======================
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outPath = outIndex >= 0 ? args[outIndex + 1] : null;
const fmt = (value: number, digits = 3) => value.toFixed(digits).replace(".", ",");
const pct = (value: number, digits = 1) => `${fmt(value * 100, digits)}%`;
const ms = (values: number[], show: (value: number) => string) => `${show(mean(values))} ± ${show(std(values))}`;
const started = Date.now();
const runs = SEEDS.map((seed) => ({ seed, users: simulate(seed) }));
const running = CONTEXT_WEIGHTS["for-you"];
const lines: string[] = [];
lines.push(evalProvenance());
lines.push("");
lines.push(`Sinh bằng \`npx tsx scripts/eval-sensitivity.ts\`. Dữ liệu **MÔ PHỎNG**, chỉ trong bộ nhớ, không có trong cơ sở dữ liệu; mô phỏng, `
  + `hạt giống và cách chia dữ liệu chép nguyên từ \`eval-recommendation.ts\` (seed ${SEEDS[0]}–${SEEDS.at(-1)}, ${USERS} người) và `
  + `\`eval-meal-plan.ts\` (seed ${MP_SEEDS[0]}–${MP_SEEDS.at(-1)}, ${MP_USERS} người). Mọi ô "a ± b": trung bình ± độ lệch chuẩn giữa ${SEEDS.length} lần mô phỏng `
  + `(độ lệch chuẩn tổng thể, chia n, cùng công thức với cột "±" sẵn có).`);
lines.push("");

// --- A. Bảng 1 (tập kiểm tra) kèm độ lệch chuẩn cho mọi cột ---
const methodNames = [
  "Ngẫu nhiên", "Phổ biến nhất", "Phổ biến nhất (không lọc an toàn)", "TT1 Nội dung", "TT2 Cộng tác", "TT3 Tri thức",
  `Bộ trộn (${fmt(running.content, 2)}/${fmt(running.collaborative, 2)}/${fmt(running.knowledge, 2)})`,
  `Bộ trộn + phổ biến (w_pop0 = ${fmt(POPULARITY_WEIGHT0, 1)})`,
];
const perSeed = runs.map(({ seed, users }) => {
  const methods: Method[] = [
    ...baselineMethods(users.flatMap((user) => user.train), seed),
    { name: methodNames[3], recommend: engine({ content: 1, collaborative: 0, knowledge: 0 }) },
    { name: methodNames[4], recommend: engine({ content: 0, collaborative: 1, knowledge: 0 }) },
    { name: methodNames[5], recommend: engine({ content: 0, collaborative: 0, knowledge: 1 }) },
    { name: methodNames[6], recommend: engine(running) },
    { name: methodNames[7], recommend: engine(running, POPULARITY_WEIGHT0) },
  ];
  return methods.map((method) => evaluate(users, method, "test"));
});
lines.push("**Bảng A — Bảng 1 (tập kiểm tra, ngữ cảnh \"for-you\") kèm độ lệch chuẩn giữa 5 lần cho mọi cột.**");
lines.push("");
lines.push("| Phương pháp | P@5 | R@5 | P@10 | R@10 | R@10 món mới | Độ phủ | Đa dạng | Lệch calo | Có đồ sắp hết hạn | Vi phạm an toàn |");
lines.push("|---|---|---|---|---|---|---|---|---|---|---|");
const testMeans: string[] = [];
methodNames.forEach((name, index) => {
  const col = (key: string) => perSeed.map((seedResults) => seedResults[index][key]);
  const num = (key: string) => ms(col(key), (v) => fmt(v));
  const per = (key: string) => ms(col(key), (v) => pct(v));
  lines.push(`| ${name} | ${num("P@5")} | ${num("R@5")} | ${num("P@10")} | ${num("R@10")} | ${num("R@10 mới")} | ${per("coverage")} | ${num("diversity")} `
    + `| ${per("calorie")} | ${per("expiring")} | ${per("violations")} |`);
  testMeans.push([fmt(mean(col("R@10"))), fmt(std(col("R@10")))].join(" ± "));
});
lines.push("");

// --- B. Độ nhạy λ, k trên tập kiểm định ---
type Config = { label: string; lambda: number; k: number };
const baseConfig: Config = { label: "đang chạy", lambda: SHRINKAGE_LAMBDA, k: NEIGHBORS_K };
const validationOf = (config: Config) => runs.map(({ users }) => evaluate(
  users, { name: config.label, recommend: engine(running, POPULARITY_WEIGHT0) }, "validation", config.lambda, config.k,
));
const sensitivityRows = (param: "lambda" | "k", values: number[]) => values.map((value) => {
  const config = { ...baseConfig, [param]: value };
  const summaries = validationOf(config);
  const col = (key: string) => summaries.map((summary) => summary[key]);
  const current = value === baseConfig[param];
  return `| ${fmt(value, 0)}${current ? "*" : ""} | ${ms(col("R@10"), (v) => fmt(v))} | ${ms(col("R@10 mới"), (v) => fmt(v))} | ${ms(col("diversity"), (v) => fmt(v))} `
    + `| ${ms(col("calorie"), (v) => pct(v))} | ${ms(col("expiring"), (v) => pct(v))} | ${ms(col("violations"), (v) => pct(v))} |`;
});
const header = "| R@10 | R@10 món mới | Đa dạng | Lệch năng lượng | Có đồ sắp hết hạn | Vi phạm an toàn |";
lines.push(`**Bảng B — Độ nhạy theo λ (co rút, thuật toán 2), tập KIỂM ĐỊNH, "for-you", K = 10; các tham số khác giữ giá trị đang chạy `
  + `(trọng số ${fmt(running.content, 2)}/${fmt(running.collaborative, 2)}/${fmt(running.knowledge, 2)}, w_pop0 = ${fmt(POPULARITY_WEIGHT0, 1)}, k = ${NEIGHBORS_K}). * = đang dùng.**`);
lines.push("");
lines.push(`| λ ${header}`);
lines.push("|---|---|---|---|---|---|---|");
lines.push(...sensitivityRows("lambda", [2, 5, 10, 20]));
lines.push("");
lines.push(`**Bảng C — Độ nhạy theo k (số láng giềng, thuật toán 2), tập KIỂM ĐỊNH, "for-you", K = 10; λ = ${SHRINKAGE_LAMBDA}, các tham số khác như bảng B. * = đang dùng.**`);
lines.push("");
lines.push(`| k ${header}`);
lines.push("|---|---|---|---|---|---|---|");
lines.push(...sensitivityRows("k", [10, 20, 30]));
lines.push("");

// --- D. Bộ tạo thực đơn: khoảng năng lượng ---
const mpRuns = MP_SEEDS.map((seed) => simulateMealPlan(seed));
const bandRows = [0.25, CALORIE_SIGMA, 0.45].map((window) => {
  const perSeedMetrics = mpRuns.map((sims) => {
    const metrics = sims.map((sim) => measurePlan(scoredPlan({
      recipes: filterRecipesForProfile(mpRecipes, sim.profile), catalog: mpRecipes, profile: sim.profile, mealsPerDay: sim.mealsPerDay,
      pantry: sim.pantry, history: sim.history, startDate: MP_START, calorieWindow: window,
    }), sim));
    return {
      calorieGap: finiteMean(metrics.map((m) => m.calorieGap)), expiringUsed: finiteMean(metrics.map((m) => m.expiringUsed)),
      repeats: finiteMean(metrics.map((m) => m.repeats)),
    };
  });
  const col = (key: "calorieGap" | "expiringUsed" | "repeats") => perSeedMetrics.map((entry) => entry[key]);
  return {
    window,
    line: `| ±${fmt(window * 100, 0)}%${window === CALORIE_SIGMA ? "*" : ""} | ${ms(col("calorieGap"), (v) => pct(v))} | ${ms(col("expiringUsed"), (v) => pct(v))} `
      + `| ${ms(col("repeats"), (v) => fmt(v, 2))} |`,
    pooled: col("calorieGap"),
  };
});
lines.push(`**Bảng D — Bộ tạo thực đơn (scoredPlan): khoảng năng lượng quanh mục tiêu bữa. ${MP_SEEDS.length} lần × ${MP_USERS} người. * = đang dùng.**`);
lines.push("");
lines.push("| Khoảng năng lượng | Lệch năng lượng ngày | Lượng đồ sắp hết hạn dùng trước hạn | Số bữa lặp trong 3 ngày / thực đơn |");
lines.push("|---|---|---|---|");
lines.push(...bandRows.map((row) => row.line));
lines.push("");
lines.push("Ghi chú: \"Lệch năng lượng ngày\" và \"Lượng đồ sắp hết hạn dùng trước hạn\" ở bảng D là trung bình theo từng lần mô phỏng rồi lấy trung bình 5 lần; "
  + "eval-meal-plan.ts gộp cả 500 thực đơn rồi lấy trung bình một lần, nên số trung bình có thể lệch rất nhỏ ở chữ số cuối.");
lines.push("");

// --- E. Tham số bỏ qua ---
lines.push("**Tham số KHÔNG đo được mà không sửa mã sản phẩm (bỏ qua theo yêu cầu):**");
lines.push("");
lines.push("| Tham số | Vì sao không truyền vào được |");
lines.push("|---|---|");
lines.push("| τ (ngày, `DECAY_TAU_DAYS`) | `decay(at, now)` được gọi không truyền τ trong `buildRatings` (collaborative.ts) và `interactionWeight` (content-based.ts) |");
lines.push("| σ (hàm Gauss, `CALORIE_SIGMA`) | `nutritionFeature` đọc thẳng hằng số; `knowledgeScore` không nhận σ |");
lines.push("| κ (khởi đầu lạnh, `COLD_START_KAPPA`) | `runRecommendation` dùng thẳng hằng số cho `coldStart`, `coldStartWeights`, `withPopularity`; `EngineQuery` không có κ |");
lines.push("| θ (MMR, `MMR_LAMBDA`) | `runRecommendation` gọi `mmr(…, query.limit)` không truyền θ; `EngineQuery` không có θ |");
lines.push("| Trọng số f_hạn (`KNOWLEDGE_WEIGHTS.expiring`) | `knowledgeScore` đọc thẳng `KNOWLEDGE_WEIGHTS`; không có tham số thay trọng số |");
lines.push("");
lines.push(`Kiểm tra khớp eval gốc: R@10 tập kiểm tra của "${methodNames[7]}" = ${testMeans[7]} (Bảng 1 gốc: 0,671 ± 0,067); `
  + `lệch năng lượng ngày ở ±35% = ${pct(mean(bandRows[1].pooled))} (eval-meal-plan: 25,4%).`);
lines.push("");
lines.push(`Thời gian chạy: ${((Date.now() - started) / 1000).toFixed(1)} s.`);

const output = lines.join("\n");
console.log(output);
if (outPath) {
  writeFileSync(outPath, `${output}\n`);
  console.log(`\nĐã ghi ${outPath}`);
}

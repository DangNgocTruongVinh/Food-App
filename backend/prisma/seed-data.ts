import type { DietType, FoodUnit, MealType } from "@prisma/client";

// Bộ công thức mẫu của Nouri. Mỗi công thức tính cho 1 khẩu phần (servings = 1) để số lượng nguyên liệu
// khớp với danh sách mua sắm. Năng lượng và chất dinh dưỡng là SỐ LIỆU ƯỚC TÍNH, tham khảo
// "Bảng thành phần thực phẩm Việt Nam" (Viện Dinh dưỡng, NXB Y học, 2007).

export type SeedIngredient = { name: string; quantity: number; unit: FoodUnit; optional?: boolean };
export type SeedRecipe = {
  slug: string; name: string; description: string; prepMinutes: number; cookMinutes: number;
  calories: number; proteinG: number; carbsG: number; fatG: number; fiberG: number;
  cuisine: SeedCuisine; dietTags: DietType[]; mealTypes: MealType[]; imageUrl: string;
  instructions: string[]; ingredients: SeedIngredient[];
};

export const seedCuisines = ["Việt Nam", "Nhật Bản", "Hàn Quốc", "Thái Lan", "Ý", "Hy Lạp", "Mỹ"] as const;
export type SeedCuisine = typeof seedCuisines[number];

// Ảnh tạm theo nhóm món; GĐ3 Admin sẽ upload ảnh thật vào imageUrl.
export const seedImageGroups = {
  grainBreakfast: "/assets/recipe-oats.jpg",
  seafood: "/assets/recipe-salmon.jpg",
  vegetarian: "/assets/recipe-vegan-bowl.jpg",
  meat: "/assets/nutrition-hero.jpg",
  drinkDessert: "/assets/community-smoothie.jpg",
} as const;

const g = (name: string, quantity: number, optional = false): SeedIngredient => ({ name, quantity, unit: "G", ...(optional ? { optional } : {}) });
const ml = (name: string, quantity: number): SeedIngredient => ({ name, quantity, unit: "ML" });
const item = (name: string, quantity: number): SeedIngredient => ({ name, quantity, unit: "ITEM" });
const img = seedImageGroups;

export const seedRecipes: SeedRecipe[] = [
  // ---------- Bữa sáng ----------
  {
    slug: "pho-bo", name: "Phở bò", cuisine: "Việt Nam",
    description: "Phở bò tái với nước dùng xương ninh trong, thơm gừng và hành nướng, hoa hồi, quế; ăn kèm hành lá, rau thơm và giá đỗ.",
    prepMinutes: 20, cookMinutes: 100, calories: 480, proteinG: 30, carbsG: 62, fatG: 11, fiberG: 2,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["BREAKFAST", "LUNCH"], imageUrl: img.meat,
    instructions: [
      "Rửa sạch xương ống bò, chần trong nước sôi 3 phút rồi đổ bỏ nước đầu để nước dùng trong.",
      "Nướng gừng và hành tím trên lửa trực tiếp 3–4 phút đến khi cháy xém vỏ, cạo sạch; rang khô hoa hồi và quế 1 phút cho thơm.",
      "Cho xương vào nồi với 1,2 lít nước, thêm gừng, hành tím, hoa hồi, quế; ninh lửa nhỏ liu riu 90 phút, vớt bọt thường xuyên.",
      "Nêm nước dùng bằng nước mắm và muối; giữ sôi lăn tăn.",
      "Thái thịt bò thật mỏng ngược thớ; chần bánh phở trong nước sôi khoảng 10 giây rồi cho ra tô.",
      "Xếp thịt bò lên bánh phở, chan nước dùng đang sôi cho thịt tái; thêm hành lá, rau thơm và giá đỗ.",
    ],
    ingredients: [
      g("Xương ống bò", 300), g("Thịt bò", 100), g("Bánh phở", 200), g("Gừng", 20), g("Hành tím", 30),
      g("Hoa hồi", 2), g("Quế", 2), ml("Nước mắm", 15), g("Muối", 2), g("Hành lá", 15), g("Rau thơm", 20), g("Giá đỗ", 50),
    ],
  },
  {
    slug: "chao-ga-hanh-gung", name: "Cháo gà hành gừng", cuisine: "Việt Nam",
    description: "Cháo gạo rang nấu bằng nước luộc gà nên ngọt và thơm, thêm ức gà xé và gừng ấm bụng; nhẹ nhàng, dễ ăn cho bữa sáng.",
    prepMinutes: 10, cookMinutes: 40, calories: 330, proteinG: 28, carbsG: 40, fatG: 5, fiberG: 1,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["BREAKFAST"], imageUrl: img.grainBreakfast,
    instructions: [
      "Vo sạch gạo, để ráo rồi rang khô trên chảo lửa vừa khoảng 3 phút đến khi hạt hơi vàng và dậy mùi thơm; gạo rang giúp cháo nhanh nhừ.",
      "Thái vài lát gừng để luộc gà, phần còn lại thái sợi để rắc lúc ăn; bóc vỏ hành tím rồi đập dập; cắt nhỏ hành lá.",
      "Cho ức gà vào nồi với 800 ml nước, gừng lát và hành tím; đun sôi rồi hạ lửa vừa luộc 15 phút, vớt bọt. Gà chín khi xiên đũa không còn nước hồng; vớt gà ra, giữ lại nước luộc.",
      "Cho gạo vào nước luộc gà, nấu lửa nhỏ khoảng 25 phút, cứ 5 phút khuấy một lần để không bén đáy, đến khi hạt gạo nở bung và cháo sánh; nếu cháo quá đặc, thêm chút nước sôi.",
      "Xé nhỏ thịt gà theo thớ, cho vào nồi cháo, nêm nước mắm cho vừa ăn rồi đun thêm 2 phút.",
      "Múc cháo ra bát, rắc gừng thái sợi, hành lá và tiêu; ăn nóng.",
    ],
    ingredients: [
      g("Gạo", 50), g("Ức gà", 100), g("Gừng", 15), g("Hành tím", 10), g("Hành lá", 10), ml("Nước mắm", 10), g("Tiêu", 1),
    ],
  },
  {
    slug: "banh-mi-op-la", name: "Bánh mì ốp la", cuisine: "Việt Nam",
    description: "Bánh mì nóng giòn kẹp hai trứng ốp la lòng đào, dưa leo mát và chút nước tương; món sáng nhanh, không dùng pate hay chả.",
    prepMinutes: 5, cookMinutes: 8, calories: 410, proteinG: 18, carbsG: 45, fatG: 17, fiberG: 2,
    dietTags: ["BALANCED", "VEGETARIAN"], mealTypes: ["BREAKFAST"], imageUrl: img.grainBreakfast,
    instructions: [
      "Làm nóng bánh mì trong lò nướng hoặc nồi chiên không dầu ở 180°C khoảng 3 phút cho vỏ giòn lại; nếu không có lò, áp bánh vào chảo khô lửa nhỏ và trở đều tay.",
      "Rửa sạch dưa leo, thái thành lát dài và mỏng để dễ kẹp.",
      "Đun nóng dầu ăn trong chảo chống dính ở lửa vừa đến khi dầu láng đều mặt chảo, đập nhẹ hai quả trứng vào, giữ cho lòng đỏ không vỡ.",
      "Chiên 3–4 phút đến khi lòng trắng chín trắng và mép hơi giòn, lòng đỏ còn lòng đào; muốn trứng chín kỹ hơn thì đậy nắp thêm 1 phút. Rắc chút tiêu.",
      "Xẻ dọc bánh mì nhưng không cắt rời, cho trứng và dưa leo vào, rưới nước tương đều lên trứng.",
      "Dùng ngay khi bánh còn nóng giòn.",
    ],
    ingredients: [item("Bánh mì", 1), item("Trứng", 2), ml("Dầu ăn", 5), g("Dưa leo", 50), ml("Nước tương", 5), g("Tiêu", 1)],
  },
  {
    slug: "xoi-dau-xanh", name: "Xôi đậu xanh muối mè", cuisine: "Việt Nam",
    description: "Xôi nếp dẻo với đậu xanh bùi, hành phi bằng dầu thực vật và muối mè; thuần chay.",
    prepMinutes: 15, cookMinutes: 35, calories: 480, proteinG: 13, carbsG: 82, fatG: 13, fiberG: 4,
    dietTags: ["VEGETARIAN", "VEGAN"], mealTypes: ["BREAKFAST"], imageUrl: img.grainBreakfast,
    instructions: [
      "Ngâm gạo nếp và đậu xanh đã cà vỏ trong nước ít nhất 4 giờ (hoặc qua đêm), sau đó vo sạch và để ráo.",
      "Trộn gạo nếp với một nhúm muối, trộn đều với đậu xanh.",
      "Hấp cách thủy lửa lớn 25–30 phút; giữa chừng mở nắp, rưới 2 thìa nước và đảo đều cho xôi chín dẻo.",
      "Phi hành tím thái mỏng với dầu ăn ở lửa vừa 3–4 phút đến khi vàng giòn, vớt ra.",
      "Giã mè rang với chút muối; xới xôi ra đĩa, rưới dầu hành, rắc hành phi và muối mè.",
    ],
    ingredients: [g("Gạo nếp", 80), g("Đậu xanh", 30), g("Hành tím", 15), ml("Dầu ăn", 10), g("Mè rang", 5), g("Muối", 2)],
  },
  {
    slug: "banh-mi-dau-hu-sa", name: "Bánh mì đậu hũ sả", cuisine: "Việt Nam",
    description: "Bánh mì kẹp đậu hũ chiên sả ớt vàng thơm, cà rốt, dưa leo và rau mùi; món sáng thuần chay, đủ đạm từ đậu hũ.",
    prepMinutes: 15, cookMinutes: 10, calories: 400, proteinG: 16, carbsG: 48, fatG: 16, fiberG: 3,
    dietTags: ["VEGETARIAN", "VEGAN"], mealTypes: ["BREAKFAST"], imageUrl: img.vegetarian,
    instructions: [
      "Cắt đậu hũ thành thanh dày khoảng 1 cm, đặt lên khăn giấy và thấm khô hai mặt để khi chiên không bắn dầu và nhanh vàng.",
      "Bóc bẹ già của sả rồi băm thật nhuyễn; băm ớt (bỏ qua nếu không ăn cay). Ướp đậu hũ với một nửa phần sả ớt và nước tương trong 10 phút.",
      "Đun nóng dầu ăn ở lửa vừa, xếp đậu hũ vào chiên mỗi mặt 2–3 phút đến khi vàng đều; hạn chế lật nhiều để đậu không vỡ.",
      "Cho phần sả ớt còn lại vào chảo, phi thơm khoảng 1 phút rồi đảo nhẹ cho sả bám quanh miếng đậu.",
      "Gọt vỏ, bào sợi cà rốt, thái lát dưa leo, nhặt rau mùi; làm nóng bánh mì ở 180°C khoảng 3 phút.",
      "Xẻ bánh mì, kẹp đậu hũ sả, cà rốt, dưa leo và rau mùi; dùng khi bánh còn ấm.",
    ],
    ingredients: [
      item("Bánh mì", 1), g("Đậu hũ", 120), g("Sả", 15), g("Ớt", 3, true), ml("Nước tương", 10), ml("Dầu ăn", 10),
      g("Cà rốt", 30), g("Dưa leo", 40), g("Rau mùi", 5),
    ],
  },
  {
    slug: "trung-chien-rau-cu", name: "Trứng chiên rau củ", cuisine: "Việt Nam",
    description: "Trứng chiên dày kiểu đúc với cà rốt, nấm rơm và hành lá, mặt ngoài vàng, bên trong mềm; nhiều đạm, ít tinh bột.",
    prepMinutes: 8, cookMinutes: 10, calories: 290, proteinG: 21, carbsG: 7, fatG: 20, fiberG: 2,
    dietTags: ["VEGETARIAN", "LOW_CARB", "HIGH_PROTEIN"], mealTypes: ["BREAKFAST", "DINNER"], imageUrl: img.grainBreakfast,
    instructions: [
      "Gọt vỏ, bào sợi cà rốt; rửa nấm rơm, cắt bỏ phần chân bám đất rồi thái mỏng; cắt nhỏ hành lá.",
      "Đập trứng vào tô, thêm nước tương và tiêu, đánh tan khoảng 1 phút đến khi lòng trắng và lòng đỏ hòa đều.",
      "Cho cà rốt, nấm và hành lá vào tô trứng, trộn đều để rau củ phân bố khắp hỗn hợp.",
      "Đun nóng dầu ăn trong chảo chống dính ở lửa vừa nhỏ, láng dầu khắp mặt chảo, đổ hỗn hợp trứng vào và dàn đều thành lớp dày.",
      "Đậy nắp chiên khoảng 5 phút đến khi mặt dưới vàng và mặt trên gần se lại; úp một chiếc đĩa lên chảo để lật trứng, rồi chiên thêm 2–3 phút.",
      "Cắt trứng thành miếng vừa ăn và dùng nóng.",
    ],
    ingredients: [item("Trứng", 3), g("Cà rốt", 40), g("Nấm rơm", 50), g("Hành lá", 10), ml("Nước tương", 5), ml("Dầu ăn", 5), g("Tiêu", 1)],
  },
  {
    slug: "yen-mach-qua-dem", name: "Yến mạch qua đêm sữa chua chuối", cuisine: "Mỹ",
    description: "Yến mạch ngâm sữa chua và sữa tươi qua đêm trong tủ lạnh, sáng ra thêm chuối; bữa sáng không cần nấu, nhiều chất xơ.",
    prepMinutes: 8, cookMinutes: 0, calories: 430, proteinG: 16, carbsG: 72, fatG: 10, fiberG: 7,
    dietTags: ["BALANCED", "VEGETARIAN"], mealTypes: ["BREAKFAST"], imageUrl: img.grainBreakfast,
    instructions: [
      "Chuẩn bị một hũ thủy tinh có nắp, dung tích khoảng 400 ml; cho yến mạch cán dẹt vào hũ.",
      "Thêm sữa chua, mật ong và phần lớn sữa tươi (giữ lại khoảng 20 ml), khuấy đều đến khi yến mạch ngập hoàn toàn và không còn chỗ khô.",
      "Đậy kín nắp, để ngăn mát tủ lạnh (khoảng 4°C) ít nhất 6 giờ hoặc qua đêm để yến mạch hút ẩm, mềm và sánh.",
      "Sáng hôm sau khuấy lại; nếu hỗn hợp quá đặc, thêm phần sữa tươi đã giữ lại.",
      "Bóc vỏ chuối, thái lát, xếp lên mặt hũ và dùng lạnh; nên dùng trong vòng 2 ngày kể từ khi ngâm.",
    ],
    ingredients: [g("Yến mạch", 50), g("Sữa chua", 100), ml("Sữa tươi", 120), item("Chuối", 1), g("Mật ong", 10)],
  },
  {
    slug: "sua-dau-nanh", name: "Sữa đậu nành", cuisine: "Việt Nam",
    description: "Sữa đậu nành tự nấu từ hạt ngâm, lọc kỹ, thơm lá dứa và ngọt nhẹ; thuần chay, uống nóng buổi sáng hoặc để lạnh làm bữa phụ.",
    prepMinutes: 15, cookMinutes: 15, calories: 200, proteinG: 14, carbsG: 16, fatG: 7, fiberG: 1,
    dietTags: ["BALANCED", "VEGETARIAN", "VEGAN"], mealTypes: ["BREAKFAST", "SNACK"], imageUrl: img.drinkDessert,
    instructions: [
      "Ngâm đậu nành trong nước khoảng 8 giờ đến khi hạt nở gấp đôi; chà nhẹ trong tay cho bong vỏ, gạn bỏ vỏ nổi và rửa sạch.",
      "Cho đậu vào máy xay cùng 500 ml nước, xay khoảng 2 phút ở tốc độ cao đến khi thật mịn.",
      "Lọc hỗn hợp qua túi vải, vắt kiệt lấy nước sữa, bỏ bã.",
      "Rửa sạch lá dứa, buộc thành bó; cho sữa và lá dứa vào nồi đun ở lửa vừa, khuấy liên tục vì sữa đậu nành rất dễ trào và cháy đáy.",
      "Khi sữa sôi, hạ lửa nhỏ nấu thêm 10 phút để sữa chín hẳn và hết mùi hăng của đậu.",
      "Vớt lá dứa, thêm đường khuấy tan; dùng nóng, hoặc để nguội rồi bảo quản ngăn mát và dùng trong 2 ngày.",
    ],
    ingredients: [g("Đậu nành", 40), g("Đường", 10), g("Lá dứa", 5)],
  },
  {
    slug: "bun-xao-chay", name: "Bún xào chay", cuisine: "Việt Nam",
    description: "Bún xào khô với đậu hũ chiên vàng, nấm rơm, cà rốt và cải thìa, nêm nước tương; thuần chay, đủ tinh bột, đạm và rau.",
    prepMinutes: 15, cookMinutes: 12, calories: 460, proteinG: 17, carbsG: 70, fatG: 13, fiberG: 5,
    dietTags: ["BALANCED", "VEGETARIAN", "VEGAN"], mealTypes: ["BREAKFAST", "LUNCH"], imageUrl: img.vegetarian,
    instructions: [
      "Cắt đậu hũ thành miếng vuông nhỏ, thấm khô; thái sợi cà rốt, cắt khúc cải thìa (để riêng phần cọng và phần lá), thái đôi nấm rơm.",
      "Trụng bún tươi qua nước sôi rồi để thật ráo, để khi xào bún không bị nát.",
      "Chiên đậu hũ với một nửa lượng dầu ở lửa vừa khoảng 5 phút đến khi vàng các mặt, để riêng.",
      "Cho phần dầu còn lại vào chảo, xào cà rốt và nấm 2 phút ở lửa lớn, thêm phần cọng cải thìa xào 1 phút rồi mới cho phần lá.",
      "Cho bún và đậu hũ vào, rưới nước tương, dùng đũa đảo nhanh tay 2–3 phút cho bún tơi và thấm đều.",
      "Rắc tiêu, tắt bếp và dùng nóng.",
    ],
    ingredients: [
      g("Bún tươi", 200), g("Đậu hũ", 100), g("Nấm rơm", 60), g("Cà rốt", 40), g("Cải thìa", 80),
      ml("Nước tương", 15), ml("Dầu ăn", 10), g("Tiêu", 1),
    ],
  },

  // ---------- Bữa trưa / tối: món mặn ----------
  {
    slug: "com-tam-suon-nuong", name: "Cơm tấm sườn nướng", cuisine: "Việt Nam",
    description: "Cơm tấm với sườn heo ướp nướng thơm, mỡ hành dầu, dưa leo, cà chua và nước mắm pha.",
    prepMinutes: 20, cookMinutes: 30, calories: 650, proteinG: 32, carbsG: 78, fatG: 22, fiberG: 2,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["LUNCH"], imageUrl: img.meat,
    instructions: [
      "Băm tỏi và hành tím; ướp sườn với một nửa nước mắm, đường, tỏi, hành tím trong ít nhất 30 phút.",
      "Vo gạo tấm, nấu với lượng nước bằng 1,1 lần gạo khoảng 20 phút cho cơm tơi.",
      "Nướng sườn trong lò hoặc nồi chiên không dầu ở 200°C khoảng 20 phút, lật mặt giữa chừng đến khi xém cạnh.",
      "Phi hành lá với dầu ăn nóng để làm mỡ hành; thái lát dưa leo và cà chua.",
      "Pha phần nước mắm còn lại với chút đường và nước ấm; xếp cơm, sườn, rưới mỡ hành, dùng kèm nước mắm.",
    ],
    ingredients: [
      g("Gạo tấm", 80), g("Sườn heo", 150), ml("Nước mắm", 20), g("Đường", 10), g("Tỏi", 5), g("Hành tím", 10),
      g("Hành lá", 10), ml("Dầu ăn", 5), g("Dưa leo", 50), g("Cà chua", 50),
    ],
  },
  {
    slug: "thit-kho-trung", name: "Thịt kho trứng (kèm cơm)", cuisine: "Việt Nam",
    description: "Thịt ba chỉ kho nước dừa với trứng luộc, nước kho sánh màu cánh gián, đậm đà kiểu miền Nam; ăn cùng cơm trắng.",
    prepMinutes: 15, cookMinutes: 60, calories: 640, proteinG: 26, carbsG: 58, fatG: 33, fiberG: 1,
    dietTags: ["BALANCED"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.meat,
    instructions: [
      "Luộc trứng trong nước sôi 10 phút, vớt ra ngâm nước lạnh rồi bóc vỏ.",
      "Rửa sạch thịt ba chỉ, cắt miếng vuông khoảng 3 cm; băm tỏi và hành tím; ướp thịt với nước mắm, đường, tỏi, hành tím trong 20 phút.",
      "Cho thịt vào nồi, đảo ở lửa vừa khoảng 5 phút đến khi thịt săn lại và ra bớt mỡ.",
      "Đổ nước dừa ngập thịt, đun sôi rồi hạ lửa nhỏ, vớt bọt để nước kho trong; kho khoảng 40 phút, không đậy kín nắp.",
      "Cho trứng vào kho thêm 15 phút, thỉnh thoảng trở trứng cho lên màu đều, đến khi nước sánh và thịt mềm.",
      "Trong lúc kho thịt, vo gạo và nấu cơm; dùng thịt kho nóng với cơm.",
    ],
    ingredients: [
      g("Thịt ba chỉ", 100), item("Trứng", 1), ml("Nước dừa", 150), ml("Nước mắm", 15), g("Đường", 5),
      g("Tỏi", 5), g("Hành tím", 10), g("Gạo", 70),
    ],
  },
  {
    slug: "ca-kho-to", name: "Cá kho tộ (kèm cơm)", cuisine: "Việt Nam",
    description: "Cá basa kho tộ với nước màu tự thắng, tiêu và ớt, thịt cá săn, nước kho sệt mặn ngọt vừa phải; ăn cùng cơm nóng.",
    prepMinutes: 15, cookMinutes: 35, calories: 520, proteinG: 30, carbsG: 62, fatG: 15, fiberG: 1,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.seafood,
    instructions: [
      "Làm sạch cá basa, cắt khúc dày 3 cm, chà muối rồi rửa lại để bớt tanh.",
      "Ướp cá với nước mắm, một nửa lượng đường, hành tím, tỏi băm và tiêu trong 15 phút.",
      "Thắng phần đường còn lại với dầu ăn ở lửa nhỏ 2–3 phút đến khi chuyển màu cánh gián.",
      "Xếp cá vào nồi đất, đổ nước màu và 100 ml nước, đun sôi rồi hạ lửa nhỏ kho 25 phút, thỉnh thoảng rưới nước lên cá.",
      "Khi nước kho sệt lại, thêm ớt, hành lá và rắc tiêu; ăn cùng cơm.",
    ],
    ingredients: [
      g("Cá basa", 150), ml("Nước mắm", 15), g("Đường", 10), g("Hành tím", 10), g("Tỏi", 5), g("Tiêu", 1),
      ml("Dầu ăn", 5), g("Ớt", 3, true), g("Hành lá", 5), g("Gạo", 70),
    ],
  },
  {
    slug: "canh-chua-ca-loc", name: "Canh chua cá lóc (kèm cơm)", cuisine: "Việt Nam",
    description: "Canh chua miền Tây nấu cá lóc với thơm, cà chua, đậu bắp, bạc hà và giá, chua ngọt từ me, thơm ngò om; ăn cùng cơm.",
    prepMinutes: 20, cookMinutes: 20, calories: 470, proteinG: 32, carbsG: 70, fatG: 5, fiberG: 4,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.seafood,
    instructions: [
      "Làm sạch cá lóc, cắt khúc dày khoảng 2 cm; ngâm me chua với 50 ml nước nóng, dầm tan rồi lọc lấy nước, bỏ hạt.",
      "Cắt thơm thành miếng mỏng, cà chua múi cau, đậu bắp xéo; tước vỏ bạc hà, cắt khúc; rửa giá đỗ; cắt nhỏ ngò om.",
      "Đun sôi 700 ml nước, cho thơm và nước me vào nấu 5 phút để nước canh có vị chua ngọt.",
      "Thả cá vào, nấu lửa vừa khoảng 8 phút đến khi thịt cá trắng và chín, vớt bọt để nước trong; không khuấy mạnh để cá không vỡ.",
      "Nêm nước mắm và đường, nếm lại cho vị chua, ngọt, mặn hài hòa.",
      "Cho cà chua, đậu bắp, bạc hà vào nấu thêm 2 phút để rau còn giòn; tắt bếp, thêm giá đỗ và ngò om. Ăn cùng cơm nấu từ gạo.",
    ],
    ingredients: [
      g("Cá lóc", 150), g("Thơm", 80), g("Cà chua", 100), g("Đậu bắp", 50), g("Bạc hà", 60), g("Giá đỗ", 50),
      g("Me chua", 20), g("Ngò om", 5), ml("Nước mắm", 15), g("Đường", 10), g("Gạo", 70),
    ],
  },
  {
    slug: "ga-xao-sa-ot", name: "Gà xào sả ớt (kèm cơm)", cuisine: "Việt Nam",
    description: "Đùi gà rút xương xào sả ớt, thịt săn vàng cạnh, thơm sả và cay nhẹ; món mặn quen thuộc ăn cùng cơm nóng.",
    prepMinutes: 15, cookMinutes: 15, calories: 600, proteinG: 34, carbsG: 60, fatG: 24, fiberG: 2,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.meat,
    instructions: [
      "Rút xương đùi gà, cắt miếng vừa ăn, thấm khô; bóc bẹ già của sả rồi băm nhuyễn; băm tỏi, hành tím; thái lát ớt.",
      "Ướp gà với nước mắm, đường và một nửa phần sả băm trong 15 phút cho thấm.",
      "Đun nóng dầu ăn ở lửa vừa, phi tỏi, hành tím và phần sả còn lại khoảng 1 phút đến khi vàng thơm; không để sả cháy vì sẽ đắng.",
      "Cho gà vào, tăng lửa lớn, xào 8–10 phút đến khi thịt săn, vàng cạnh và không còn nước hồng khi cắt thử.",
      "Thêm ớt, đảo đều 1 phút; nếm và nêm lại cho vừa ăn.",
      "Nấu cơm từ gạo; dùng gà xào nóng với cơm.",
    ],
    ingredients: [
      g("Đùi gà", 150), g("Sả", 30), g("Ớt", 5, true), g("Tỏi", 5), g("Hành tím", 10), ml("Nước mắm", 10),
      g("Đường", 5), ml("Dầu ăn", 10), g("Gạo", 70),
    ],
  },
  {
    slug: "canh-bi-do-tom", name: "Canh bí đỏ nấu tôm (kèm cơm)", cuisine: "Việt Nam",
    description: "Canh bí đỏ ngọt bùi nấu với tôm tươi băm, nước canh ngọt tự nhiên, nhẹ bụng; ăn cùng cơm cho bữa trưa hoặc tối.",
    prepMinutes: 12, cookMinutes: 18, calories: 420, proteinG: 24, carbsG: 68, fatG: 6, fiberG: 3,
    dietTags: ["BALANCED"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.seafood,
    instructions: [
      "Gọt vỏ bí đỏ, bỏ ruột và hạt, cắt miếng vuông khoảng 2 cm rồi rửa sạch.",
      "Bóc vỏ tôm, rút chỉ đen trên lưng, rửa sạch rồi băm sơ; thái mỏng hành tím, cắt nhỏ hành lá.",
      "Đun nóng dầu ăn trong nồi, phi hành tím đến thơm, cho tôm vào xào khoảng 2 phút đến khi tôm chuyển đỏ.",
      "Thêm 600 ml nước, đun sôi, vớt bọt rồi cho bí đỏ vào nấu ở lửa vừa 12–15 phút đến khi xiên đũa vào bí thấy mềm.",
      "Nêm nước mắm cho vừa ăn; không nấu quá lâu để bí không nát làm canh đục.",
      "Thêm hành lá và tiêu rồi tắt bếp; ăn cùng cơm nấu từ gạo.",
    ],
    ingredients: [g("Bí đỏ", 200), g("Tôm", 100), g("Hành tím", 5), ml("Dầu ăn", 5), ml("Nước mắm", 10), g("Hành lá", 10), g("Tiêu", 1), g("Gạo", 70)],
  },
  {
    slug: "bun-cha-ha-noi", name: "Bún chả Hà Nội", cuisine: "Việt Nam",
    description: "Chả viên và thịt ba chỉ nướng than, chan nước mắm chua ngọt với đu đủ xanh, ăn kèm bún và rau sống.",
    prepMinutes: 30, cookMinutes: 20, calories: 640, proteinG: 30, carbsG: 72, fatG: 26, fiberG: 3,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["LUNCH"], imageUrl: img.meat,
    instructions: [
      "Băm tỏi, hành tím; ướp thịt heo xay và thịt ba chỉ thái mỏng với một nửa nước mắm, một nửa đường, tỏi, hành tím trong 30 phút.",
      "Vo thịt xay thành viên dẹt; nướng cả chả viên và thịt ba chỉ ở 200°C khoảng 15–20 phút, lật mặt giữa chừng.",
      "Pha nước chấm: phần nước mắm, đường còn lại với giấm và 100 ml nước ấm, khuấy tan, thêm ớt băm.",
      "Thái mỏng đu đủ xanh và cà rốt, ngâm vào nước chấm.",
      "Cho chả nướng vào bát nước chấm; dùng cùng bún tươi, xà lách và rau thơm.",
    ],
    ingredients: [
      g("Bún tươi", 200), g("Thịt heo xay", 80), g("Thịt ba chỉ", 60), ml("Nước mắm", 20), g("Đường", 15), ml("Giấm", 10),
      g("Tỏi", 5), g("Hành tím", 10), g("Ớt", 3, true), g("Đu đủ xanh", 50), g("Cà rốt", 30), g("Xà lách", 50), g("Rau thơm", 20),
    ],
  },
  {
    slug: "bun-bo-nam-bo", name: "Bún bò Nam Bộ", cuisine: "Việt Nam",
    description: "Bún trộn thịt bò xào sả, rau sống, hành phi và đậu phộng rang, chan nước mắm pha.",
    prepMinutes: 20, cookMinutes: 10, calories: 580, proteinG: 35, carbsG: 66, fatG: 19, fiberG: 4,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["LUNCH"], imageUrl: img.meat,
    instructions: [
      "Thái mỏng thịt bò, ướp với sả băm, tỏi băm và một nửa nước mắm trong 15 phút.",
      "Phi hành tím thái mỏng với dầu ăn ở lửa vừa đến khi vàng giòn, vớt ra; giã dập đậu phộng rang.",
      "Dùng dầu còn lại trong chảo xào bò ở lửa lớn 2–3 phút đến khi vừa chín tới.",
      "Pha nước mắm còn lại với đường và 60 ml nước ấm.",
      "Xếp xà lách, rau thơm, dưa leo, giá đỗ và bún vào tô, thêm bò xào, hành phi, đậu phộng; chan nước mắm rồi trộn đều.",
    ],
    ingredients: [
      g("Bún tươi", 200), g("Thịt bò", 120), g("Sả", 10), g("Tỏi", 5), ml("Nước mắm", 20), g("Đường", 10), g("Hành tím", 15),
      ml("Dầu ăn", 10), g("Đậu phộng", 15), g("Xà lách", 50), g("Rau thơm", 15), g("Dưa leo", 50), g("Giá đỗ", 50),
    ],
  },
  {
    slug: "bo-xao-bong-cai", name: "Bò xào bông cải", cuisine: "Việt Nam",
    description: "Thịt bò thái mỏng xào nhanh với bông cải xanh và cà rốt, bò mềm, rau giòn xanh; không kèm cơm, nhiều đạm, ít tinh bột.",
    prepMinutes: 15, cookMinutes: 10, calories: 360, proteinG: 38, carbsG: 14, fatG: 17, fiberG: 6,
    dietTags: ["LOW_CARB", "HIGH_PROTEIN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.meat,
    instructions: [
      "Thái thịt bò thật mỏng, cắt ngang thớ để thịt mềm; ướp với một nửa nước tương, một nửa tỏi băm và tiêu trong 10 phút.",
      "Cắt bông cải xanh thành từng nhánh nhỏ, ngâm nước 5 phút rồi rửa lại; gọt vỏ, thái lát cà rốt.",
      "Chần bông cải và cà rốt trong nước sôi 1 phút, vớt ra thả vào nước lạnh để giữ màu xanh, để ráo.",
      "Đun nóng dầu ăn ở lửa lớn, phi phần tỏi còn lại cho thơm, cho bò vào xào nhanh 1–2 phút đến khi vừa tái thì trút ra đĩa.",
      "Cho bông cải và cà rốt vào chảo xào 2 phút, thêm phần nước tương còn lại.",
      "Đổ bò vào đảo nhanh 30 giây cho nóng đều, tắt bếp và dùng ngay để bò không bị dai.",
    ],
    ingredients: [g("Thịt bò", 150), g("Bông cải xanh", 200), g("Cà rốt", 50), g("Tỏi", 10), ml("Nước tương", 15), ml("Dầu ăn", 10), g("Tiêu", 1)],
  },
  {
    slug: "ca-hap-gung-hanh", name: "Cá hấp gừng hành, rau luộc", cuisine: "Việt Nam",
    description: "Cá diêu hồng hấp với gừng và hành lá, rưới dầu nóng và nước tương, ăn kèm cải ngọt luộc; thanh nhẹ, nhiều đạm, ít tinh bột.",
    prepMinutes: 15, cookMinutes: 20, calories: 300, proteinG: 38, carbsG: 8, fatG: 12, fiberG: 4,
    dietTags: ["LOW_CARB", "HIGH_PROTEIN"], mealTypes: ["DINNER"], imageUrl: img.seafood,
    instructions: [
      "Làm sạch cá diêu hồng: đánh vảy, bỏ mang và ruột; khứa vài đường chéo trên thân để gia vị thấm, rồi thấm khô.",
      "Thái sợi gừng, cắt khúc hành lá; lót một nửa gừng hành xuống đĩa, đặt cá lên và rải phần còn lại lên mặt cá.",
      "Đun sôi nước trong nồi hấp rồi mới đặt đĩa cá vào; hấp lửa lớn 12–15 phút đến khi thịt cá trắng đục, xiên đũa vào phần dày nhất thấy chín tới xương.",
      "Đun nóng dầu ăn đến khi bốc khói nhẹ, rưới lên cá để gừng hành dậy mùi, sau đó rưới nước tương.",
      "Đun sôi nước với muối, luộc cải ngọt khoảng 2 phút cho rau vừa chín và còn xanh, vớt ra để ráo.",
      "Dùng cá nóng kèm cải ngọt luộc.",
    ],
    ingredients: [g("Cá diêu hồng", 200), g("Gừng", 20), g("Hành lá", 20), ml("Nước tương", 15), ml("Dầu ăn", 5), g("Cải ngọt", 200), g("Muối", 1)],
  },

  // ---------- Bữa trưa / tối: món chay ----------
  {
    slug: "dau-hu-sot-ca-chua", name: "Đậu hũ sốt cà chua (kèm cơm)", cuisine: "Việt Nam",
    description: "Đậu hũ chiên vàng om trong sốt cà chua chua ngọt, nêm nước tương, rắc hành lá; món thuần chay đưa cơm, dễ làm.",
    prepMinutes: 10, cookMinutes: 15, calories: 560, proteinG: 22, carbsG: 66, fatG: 22, fiberG: 4,
    dietTags: ["BALANCED", "VEGETARIAN", "VEGAN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.vegetarian,
    instructions: [
      "Cắt đậu hũ miếng vuông khoảng 3 cm, thấm khô bằng khăn giấy; cà chua bỏ hạt, thái hạt lựu; cắt nhỏ hành lá.",
      "Đun nóng dầu ăn ở lửa vừa, chiên đậu hũ 5–6 phút, trở nhẹ tay đến khi vàng đều các mặt, vớt ra.",
      "Để lại khoảng một thìa dầu trong chảo, xào cà chua 4–5 phút, dùng muôi ấn nhẹ cho cà chua mềm và ra nước sốt.",
      "Thêm nước tương, đường và khoảng 50 ml nước, đun sôi đến khi sốt hơi sánh; nếm lại vị chua ngọt.",
      "Cho đậu hũ vào, đảo nhẹ cho sốt bám đều, đun nhỏ lửa 3 phút để đậu thấm sốt.",
      "Rắc hành lá, tắt bếp; dùng với cơm nấu từ gạo.",
    ],
    ingredients: [g("Đậu hũ", 200), g("Cà chua", 150), g("Hành lá", 10), ml("Nước tương", 15), g("Đường", 5), ml("Dầu ăn", 10), g("Gạo", 70)],
  },
  {
    slug: "canh-chua-chay", name: "Canh chua chay (kèm cơm)", cuisine: "Việt Nam",
    description: "Canh chua chay với đậu hũ chiên, nấm rơm, thơm, cà chua, đậu bắp và bạc hà, chua thanh từ me, nêm nước tương; thuần chay, ăn cùng cơm.",
    prepMinutes: 20, cookMinutes: 15, calories: 440, proteinG: 17, carbsG: 74, fatG: 9, fiberG: 6,
    dietTags: ["VEGETARIAN", "VEGAN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.vegetarian,
    instructions: [
      "Ngâm me chua với 50 ml nước nóng, dầm tan rồi lọc lấy nước, bỏ hạt.",
      "Cắt đậu hũ miếng vừa ăn, thấm khô, chiên sơ với dầu ăn khoảng 3 phút cho vàng mặt để khi nấu không bị vỡ.",
      "Cắt thơm miếng mỏng, cà chua múi cau, đậu bắp xéo; tước vỏ bạc hà, cắt khúc; cắt bỏ chân nấm rơm, rửa sạch; rửa giá đỗ, cắt nhỏ ngò om.",
      "Đun sôi 700 ml nước với thơm và nước me trong 5 phút.",
      "Cho nấm rơm và đậu hũ vào nấu 4 phút; nêm nước tương và đường, nếm cho vị chua ngọt vừa.",
      "Thêm cà chua, đậu bắp, bạc hà, nấu 2 phút rồi tắt bếp; cho giá đỗ và ngò om vào. Ăn cùng cơm nấu từ gạo.",
    ],
    ingredients: [
      g("Đậu hũ", 100), g("Nấm rơm", 80), g("Thơm", 80), g("Cà chua", 100), g("Đậu bắp", 50), g("Bạc hà", 60), g("Giá đỗ", 50),
      g("Me chua", 20), g("Ngò om", 5), ml("Nước tương", 20), g("Đường", 10), ml("Dầu ăn", 5), g("Gạo", 70),
    ],
  },
  {
    slug: "nam-kho-tieu", name: "Nấm kho tiêu (kèm cơm)", cuisine: "Việt Nam",
    description: "Nấm đông cô và nấm bào ngư kho với nước tương, đường và tiêu đến khi sệt lại, thơm cay, đậm vị; món thuần chay đưa cơm.",
    prepMinutes: 10, cookMinutes: 20, calories: 420, proteinG: 12, carbsG: 72, fatG: 11, fiberG: 6,
    dietTags: ["VEGETARIAN", "VEGAN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.vegetarian,
    instructions: [
      "Rửa sạch nấm đông cô và nấm bào ngư, cắt bỏ phần chân cứng, vắt ráo; xé nấm bào ngư thành sợi to.",
      "Đun nóng dầu ăn trong nồi hoặc chảo sâu lòng ở lửa vừa, cho nấm vào xào khoảng 3 phút đến khi nấm săn lại và dậy mùi.",
      "Thêm nước tương, đường và 80 ml nước, đảo đều cho nấm ngấm gia vị.",
      "Đun sôi rồi hạ lửa nhỏ, kho 12–15 phút, thỉnh thoảng đảo nhẹ, đến khi nước kho sệt lại và bám quanh nấm.",
      "Rắc tiêu xay và ớt thái lát, đảo đều 1 phút rồi tắt bếp.",
      "Ăn nóng cùng cơm nấu từ gạo.",
    ],
    ingredients: [g("Nấm đông cô", 150), g("Nấm bào ngư", 100), ml("Nước tương", 20), g("Đường", 10), ml("Dầu ăn", 10), g("Tiêu", 2), g("Ớt", 3, true), g("Gạo", 70)],
  },
  {
    slug: "com-chien-chay", name: "Cơm chiên chay rau củ nấm", cuisine: "Việt Nam",
    description: "Cơm chiên tơi hạt với cà rốt, đậu Hà Lan, bắp và nấm, nêm nước tương; thuần chay.",
    prepMinutes: 15, cookMinutes: 12, calories: 540, proteinG: 13, carbsG: 88, fatG: 16, fiberG: 6,
    dietTags: ["VEGETARIAN", "VEGAN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.vegetarian,
    instructions: [
      "Nấu cơm từ gạo và để nguội hẳn (tốt nhất cơm để ngăn mát từ hôm trước) để khi chiên không bị nát.",
      "Thái hạt lựu cà rốt và nấm rơm; chần cà rốt, đậu Hà Lan và bắp ngọt trong nước sôi 2 phút.",
      "Đun nóng dầu ăn ở lửa lớn, xào nấm 2 phút, thêm rau củ đã chần xào tiếp 1 phút.",
      "Cho cơm vào, dùng muôi tán đều và đảo liên tục 4–5 phút đến khi hạt cơm săn.",
      "Rưới nước tương quanh thành chảo, đảo đều, thêm hành lá rồi tắt bếp.",
    ],
    ingredients: [g("Gạo", 80), g("Cà rốt", 40), g("Đậu Hà Lan", 40), g("Bắp ngọt", 40), g("Nấm rơm", 50), g("Hành lá", 10), ml("Nước tương", 15), ml("Dầu ăn", 15)],
  },

  // ---------- Món nước ngoài ----------
  {
    slug: "mi-y-sot-bo-bam", name: "Mì Ý sốt bò bằm", cuisine: "Ý",
    description: "Mì Ý sốt bò bằm kiểu Bolognese giản lược: hành tây, tỏi và thịt bò xay om cùng cà chua đến khi sốt sệt, rưới lên spaghetti.",
    prepMinutes: 10, cookMinutes: 30, calories: 660, proteinG: 34, carbsG: 76, fatG: 24, fiberG: 5,
    dietTags: ["BALANCED"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.meat,
    instructions: [
      "Băm nhỏ hành tây và tỏi; rửa sạch cà chua, thái hạt lựu.",
      "Đun nóng dầu ô liu ở lửa vừa, phi hành tây và tỏi khoảng 3 phút đến khi hành mềm trong và thơm.",
      "Cho thịt bò xay vào xào khoảng 5 phút, dùng muôi tán tơi để thịt không vón cục, đến khi thịt săn và đổi màu.",
      "Thêm cà chua, một nửa lượng muối, tiêu và 100 ml nước; đun sôi rồi hạ lửa nhỏ, đun liu riu khoảng 20 phút, thỉnh thoảng khuấy, đến khi sốt sệt.",
      "Trong lúc đun sốt, đun sôi nồi nước với phần muối còn lại, luộc mì Ý 9–10 phút (theo hướng dẫn trên gói) đến khi mì chín vừa, vớt ra để ráo.",
      "Cho mì ra đĩa, rưới sốt bò bằm lên trên hoặc trộn đều mì với sốt; dùng nóng.",
    ],
    ingredients: [g("Mì Ý", 90), g("Thịt bò xay", 100), g("Cà chua", 150), g("Hành tây", 50), g("Tỏi", 10), ml("Dầu ô liu", 10), g("Muối", 2), g("Tiêu", 1)],
  },
  {
    slug: "ga-teriyaki", name: "Gà teriyaki (kèm cơm)", cuisine: "Nhật Bản",
    description: "Đùi gà áp chảo sốt teriyaki tự làm từ nước tương, mật ong và gừng, ăn cùng cơm và bông cải.",
    prepMinutes: 10, cookMinutes: 20, calories: 620, proteinG: 36, carbsG: 75, fatG: 17, fiberG: 3,
    dietTags: ["BALANCED", "HIGH_PROTEIN"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.meat,
    instructions: [
      "Pha sốt teriyaki: băm nhuyễn gừng và tỏi, khuấy cùng nước tương, mật ong và 30 ml nước đến khi mật ong tan.",
      "Rút xương đùi gà, để nguyên miếng; khứa nhẹ phần thịt dày cho gà chín đều, thấm khô da.",
      "Đun nóng dầu ăn trong chảo ở lửa vừa, đặt gà mặt da xuống, áp chảo 6–7 phút không xê dịch đến khi da vàng giòn; lật mặt áp thêm 5 phút.",
      "Đổ sốt vào chảo, hạ lửa nhỏ, đun 3–4 phút, liên tục rưới sốt lên gà đến khi sốt sánh bóng và bám đều; không để lửa lớn vì mật ong dễ cháy.",
      "Hấp bông cải xanh khoảng 3 phút cho vừa chín và còn xanh; nấu cơm từ gạo.",
      "Thái gà thành lát, rưới phần sốt còn lại, rắc mè rang; dùng cùng cơm và bông cải.",
    ],
    ingredients: [
      g("Đùi gà", 150), ml("Nước tương", 20), g("Mật ong", 15), g("Gừng", 10), g("Tỏi", 5), ml("Dầu ăn", 5),
      g("Mè rang", 3), g("Bông cải xanh", 100), g("Gạo", 70),
    ],
  },
  {
    slug: "com-tron-han-quoc", name: "Cơm trộn Hàn Quốc (bibimbap)", cuisine: "Hàn Quốc",
    description: "Bibimbap không thịt: cơm nóng xếp cùng rau bó xôi, giá, cà rốt, nấm, dưa leo, trứng ốp la và tương ớt Hàn Quốc, trộn đều trước khi ăn.",
    prepMinutes: 20, cookMinutes: 15, calories: 520, proteinG: 17, carbsG: 78, fatG: 15, fiberG: 6,
    dietTags: ["BALANCED", "VEGETARIAN"], mealTypes: ["LUNCH"], imageUrl: img.vegetarian,
    instructions: [
      "Nấu cơm từ gạo và giữ nóng.",
      "Chần rau cải bó xôi và giá đỗ trong nước sôi 1 phút, vớt ra vắt ráo, trộn mỗi loại với một ít dầu mè.",
      "Thái sợi cà rốt, dưa leo và nấm đông cô; xào cà rốt và nấm với dầu ăn ở lửa vừa khoảng 2 phút đến khi vừa chín, để riêng.",
      "Ốp la trứng ở lửa vừa khoảng 3 phút, giữ lòng đỏ còn mềm.",
      "Cho cơm nóng vào tô, xếp từng loại rau thành từng phần quanh mặt cơm, đặt trứng ở giữa.",
      "Thêm tương ớt Hàn Quốc, rắc mè rang; trộn đều cả tô trước khi ăn để lòng đỏ và tương phủ đều cơm.",
    ],
    ingredients: [
      g("Gạo", 70), item("Trứng", 1), g("Rau cải bó xôi", 80), g("Giá đỗ", 50), g("Cà rốt", 40), g("Nấm đông cô", 50),
      g("Dưa leo", 40), g("Tương ớt Hàn Quốc", 15), ml("Dầu mè", 5), ml("Dầu ăn", 5), g("Mè rang", 3),
    ],
  },
  {
    slug: "pad-thai-tom", name: "Pad Thái tôm", cuisine: "Thái Lan",
    description: "Bánh phở xào kiểu Thái với tôm, trứng, đậu hũ, giá, hẹ và đậu phộng, sốt me chua ngọt.",
    prepMinutes: 20, cookMinutes: 12, calories: 640, proteinG: 32, carbsG: 80, fatG: 22, fiberG: 3,
    dietTags: ["BALANCED"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.seafood,
    instructions: [
      "Pha sốt: dầm me chua với 40 ml nước nóng, lọc lấy nước, khuấy cùng nước mắm và đường.",
      "Bóc vỏ tôm, rút chỉ; cắt đậu hũ hạt lựu; cắt khúc hẹ; rang và giã dập đậu phộng.",
      "Đun nóng dầu ăn ở lửa lớn, chiên đậu hũ 2 phút, cho tôm vào xào 2 phút đến khi đỏ.",
      "Đẩy tôm sang một bên, đập trứng vào chảo đánh tơi, rồi cho bánh phở và sốt me vào đảo đều 3 phút.",
      "Thêm giá đỗ và hẹ đảo 30 giây, tắt bếp; rắc đậu phộng, vắt chanh khi ăn.",
    ],
    ingredients: [
      g("Bánh phở", 150), g("Tôm", 100), item("Trứng", 1), g("Đậu hũ", 50), g("Giá đỗ", 50), g("Hẹ", 20), g("Đậu phộng", 15),
      g("Me chua", 20), ml("Nước mắm", 15), g("Đường", 10), ml("Dầu ăn", 10), item("Chanh", 1),
    ],
  },
  {
    slug: "salad-hy-lap", name: "Salad Hy Lạp phô mai feta", cuisine: "Hy Lạp",
    description: "Salad dưa leo, cà chua, ớt chuông, ô liu và phô mai feta trộn dầu ô liu; ít tinh bột.",
    prepMinutes: 15, cookMinutes: 0, calories: 390, proteinG: 12, carbsG: 18, fatG: 31, fiberG: 5,
    dietTags: ["VEGETARIAN", "LOW_CARB"], mealTypes: ["LUNCH", "DINNER"], imageUrl: img.vegetarian,
    instructions: [
      "Rửa sạch dưa leo, cà chua, ớt chuông và hành tây, để thật ráo nước.",
      "Cắt dưa leo và cà chua thành miếng vừa ăn, thái sợi ớt chuông, thái hành tây thành lát mỏng.",
      "Ngâm hành tây trong nước lạnh 5 phút để bớt hăng, vớt ra để ráo.",
      "Pha sốt: khuấy đều dầu ô liu, giấm và lá oregano khô trong một chén nhỏ.",
      "Cho rau củ và ô liu đen vào tô lớn, rưới sốt, trộn nhẹ tay để rau không dập.",
      "Cắt phô mai feta thành khối, đặt lên mặt salad; dùng ngay khi rau còn giòn, không trộn sẵn quá lâu vì rau sẽ ra nước.",
    ],
    ingredients: [
      g("Dưa leo", 150), g("Cà chua", 150), g("Ớt chuông", 80), g("Hành tây", 40), g("Ô liu đen", 30),
      g("Phô mai feta", 60), ml("Dầu ô liu", 15), ml("Giấm", 10), g("Lá oregano khô", 1),
    ],
  },

  // ---------- Bữa phụ ----------
  {
    slug: "goi-cuon-tom-thit", name: "Gỏi cuốn tôm thịt", cuisine: "Việt Nam",
    description: "Gỏi cuốn bánh tráng với tôm, thịt heo luộc, bún và rau sống, chấm tương đen đậu phộng; mỗi phần hai cuốn, hợp làm bữa phụ hoặc bữa trưa nhẹ.",
    prepMinutes: 25, cookMinutes: 10, calories: 320, proteinG: 20, carbsG: 42, fatG: 8, fiberG: 2,
    dietTags: ["BALANCED"], mealTypes: ["SNACK", "LUNCH"], imageUrl: img.seafood,
    instructions: [
      "Luộc thịt heo nạc trong nước sôi khoảng 12 phút đến khi xiên đũa không còn nước hồng, để nguội rồi thái lát mỏng.",
      "Luộc tôm 2–3 phút đến khi tôm đỏ và cong lại, vớt ra, bóc vỏ, rút chỉ và chẻ đôi theo chiều dọc.",
      "Rửa sạch xà lách, rau thơm và hẹ, để ráo.",
      "Nhúng nhanh bánh tráng qua nước rồi trải ra mặt phẳng; xếp xà lách, bún, rau thơm, thịt, sau đó đặt tôm với mặt đỏ úp xuống ở mép trên.",
      "Gấp hai mép bên vào, cuộn chặt tay, cài một cọng hẹ ở đầu cuốn; làm tương tự với cuốn thứ hai.",
      "Pha nước chấm: khuấy tương đen với chút nước ấm, đun sôi 1 phút, để nguội rồi rắc đậu phộng giã dập.",
    ],
    ingredients: [
      g("Bánh tráng", 20), g("Bún tươi", 60), g("Tôm", 50), g("Thịt heo nạc", 40), g("Xà lách", 30), g("Rau thơm", 10),
      g("Hẹ", 5), g("Tương đen", 15), g("Đậu phộng", 8),
    ],
  },
  {
    slug: "che-dau-den", name: "Chè đậu đen", cuisine: "Việt Nam",
    description: "Chè đậu đen ninh nhừ, hạt mềm mà vẫn nguyên, ngọt thanh, ăn kèm nước cốt dừa béo nhẹ; thuần chay, dùng nóng hoặc lạnh.",
    prepMinutes: 10, cookMinutes: 50, calories: 270, proteinG: 9, carbsG: 46, fatG: 6, fiberG: 5,
    dietTags: ["VEGETARIAN", "VEGAN"], mealTypes: ["SNACK"], imageUrl: img.drinkDessert,
    instructions: [
      "Ngâm đậu đen trong nước khoảng 4 giờ, đãi sạch và bỏ hạt lép nổi trên mặt nước.",
      "Cho đậu vào nồi với 600 ml nước, đun sôi rồi hạ lửa nhỏ, vớt bọt.",
      "Ninh khoảng 40 phút đến khi hạt nở mềm nhưng còn nguyên; nếu nước cạn, thêm một ít nước sôi.",
      "Thêm đường và một nhúm muối, khuấy nhẹ, nấu thêm 10 phút cho đậu thấm ngọt.",
      "Đun ấm nước cốt dừa với phần muối còn lại ở lửa nhỏ, khuấy đều, không đun sôi lâu vì nước cốt dừa dễ tách dầu.",
      "Múc chè ra chén, rưới nước cốt dừa; dùng nóng, hoặc để nguội rồi cho vào ngăn mát.",
    ],
    ingredients: [g("Đậu đen", 40), g("Đường", 20), ml("Nước cốt dừa", 30), g("Muối", 1)],
  },
  {
    slug: "sua-chua-nep-cam", name: "Sữa chua nếp cẩm", cuisine: "Việt Nam",
    description: "Nếp cẩm nấu dẻo, ngọt nhẹ, để nguội rồi ăn cùng sữa chua mát lạnh; vị chua ngọt hài hòa, hợp làm bữa phụ.",
    prepMinutes: 10, cookMinutes: 40, calories: 260, proteinG: 7, carbsG: 48, fatG: 3, fiberG: 2,
    dietTags: ["VEGETARIAN"], mealTypes: ["SNACK"], imageUrl: img.drinkDessert,
    instructions: [
      "Vo sạch nếp cẩm, ngâm trong nước khoảng 6 giờ cho hạt mềm, rồi vo lại và để ráo.",
      "Cho nếp cẩm vào nồi với 300 ml nước, đun sôi rồi hạ lửa nhỏ.",
      "Nấu khoảng 35 phút, cứ 5 phút khuấy một lần để không bén đáy, đến khi hạt chín mềm và hỗn hợp sánh lại; nếu cạn nước sớm, thêm một ít nước sôi.",
      "Thêm đường, khuấy tan, nấu thêm 2 phút rồi tắt bếp.",
      "Để nếp cẩm nguội hẳn, cho vào hộp kín và cất ngăn mát.",
      "Khi ăn, múc nếp cẩm ra ly, thêm sữa chua lên trên, khuấy nhẹ và dùng lạnh.",
    ],
    ingredients: [g("Nếp cẩm", 40), g("Sữa chua", 100), g("Đường", 10)],
  },
  {
    slug: "sinh-to-bo", name: "Sinh tố bơ", cuisine: "Việt Nam",
    description: "Sinh tố bơ xay cùng sữa tươi, chút sữa đặc và đá, béo mịn, mát lạnh; bữa phụ nhanh, nhiều chất xơ từ quả bơ.",
    prepMinutes: 5, cookMinutes: 0, calories: 280, proteinG: 5, carbsG: 22, fatG: 19, fiberG: 7,
    dietTags: ["VEGETARIAN"], mealTypes: ["SNACK"], imageUrl: img.drinkDessert,
    instructions: [
      "Chọn quả bơ chín vừa, ấn nhẹ thấy hơi mềm; rửa sạch, bổ đôi theo chiều dọc và bỏ hạt.",
      "Dùng thìa nạo lấy phần thịt bơ, tránh nạo sát vỏ vì phần này có vị đắng.",
      "Cho thịt bơ, sữa tươi, sữa đặc và đá viên vào máy xay.",
      "Xay ở tốc độ cao 40–60 giây đến khi hỗn hợp mịn, không còn đá vụn; nếu quá đặc, dừng máy khuấy đều rồi xay thêm vài giây.",
      "Rót ra ly và dùng ngay để bơ không bị thâm và không tách nước; không nên xay sẵn rồi để lâu.",
    ],
    ingredients: [item("Quả bơ", 0.5), ml("Sữa tươi", 100), ml("Sữa đặc", 15), g("Đá viên", 100)],
  },
  {
    slug: "khoai-lang-luoc", name: "Khoai lang luộc", cuisine: "Việt Nam",
    description: "Khoai lang luộc nguyên vỏ, ruột bùi ngọt, nhiều chất xơ; bữa phụ thuần chay đơn giản, dễ chuẩn bị trước và mang theo.",
    prepMinutes: 5, cookMinutes: 25, calories: 240, proteinG: 2, carbsG: 56, fatG: 0, fiberG: 5,
    dietTags: ["BALANCED", "VEGETARIAN", "VEGAN"], mealTypes: ["SNACK"], imageUrl: img.grainBreakfast,
    instructions: [
      "Chọn củ khoai lang chắc, vỏ không bị sùng; rửa sạch đất bằng bàn chải, cắt bỏ hai đầu và giữ nguyên vỏ.",
      "Nếu củ to, cắt đôi để khoai chín đều.",
      "Cho khoai vào nồi, đổ nước ngập khoai và thêm một nhúm muối.",
      "Đun sôi rồi hạ lửa vừa, đậy nắp luộc 20–25 phút đến khi xiên tăm vào giữa củ thấy mềm.",
      "Chắt bỏ nước, để khoai trong nồi thêm 2 phút cho ráo mặt vỏ.",
      "Dùng khi còn ấm; khoai đã nguội cho vào hộp kín, bảo quản ngăn mát và dùng trong ngày.",
    ],
    ingredients: [g("Khoai lang", 200), g("Muối", 1)],
  },
];

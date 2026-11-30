# Ảnh món cần tìm

Lấy từ cơ sở dữ liệu đang chạy (Docker, 30/11/2026): mọi công thức đang hiển thị (gồm cả món Admin tạo thêm, bỏ món đã ẩn/đã xóa)
có `imageUrl` rỗng hoặc là ảnh tạm `/assets/*.jpg`. Danh sách món đầy đủ: `npm run upload:recipe-photos -w backend -- --list`.
Đặt ảnh tên `<slug>.jpg` (hoặc .png, .webp, ≤ 5 MB) vào một thư mục, kèm `nguon.txt` mỗi dòng `slug|nguồn ảnh` (đường dẫn, tác giả,
giấy phép), rồi chạy `npm run upload:recipe-photos -w backend -- --dir <thư mục> --dry-run` để kiểm, bỏ `--dry-run` để tải thật.
Chạy trên máy (thư mục ảnh ở máy): đặt `DATABASE_URL` tới Postgres của Docker (`localhost:5432`), `JWT_SECRET`, `CLOUDINARY_*` như
`backend/.env.example`. Ảnh được xóa EXIF và tải bằng đúng luồng "Thay ảnh" của Admin (ghi nhật ký Admin, xóa ảnh cũ sau khi lưu).

**Đã có ảnh thật: 4 / 33 món** (còn 29 món cần ảnh).

| # | Slug (tên file ảnh) | Tên món | Ảnh hiện tại |
|---|---|---|---|
| 1 | `xoi-dau-xanh` | Xôi đậu xanh muối mè | `/assets/recipe-oats.jpg` |
| 2 | `banh-mi-dau-hu-sa` | Bánh mì đậu hũ sả | `/assets/recipe-vegan-bowl.jpg` |
| 3 | `trung-chien-rau-cu` | Trứng chiên rau củ | `/assets/recipe-oats.jpg` |
| 4 | `yen-mach-qua-dem` | Yến mạch qua đêm sữa chua chuối | `/assets/recipe-oats.jpg` |
| 5 | `sua-dau-nanh` | Sữa đậu nành | `/assets/community-smoothie.jpg` |
| 6 | `bun-xao-chay` | Bún xào chay | `/assets/recipe-vegan-bowl.jpg` |
| 7 | `com-tam-suon-nuong` | Cơm tấm sườn nướng | `/assets/nutrition-hero.jpg` |
| 8 | `thit-kho-trung` | Thịt kho trứng (kèm cơm) | `/assets/nutrition-hero.jpg` |
| 9 | `ca-kho-to` | Cá kho tộ (kèm cơm) | `/assets/recipe-salmon.jpg` |
| 10 | `canh-chua-ca-loc` | Canh chua cá lóc (kèm cơm) | `/assets/recipe-salmon.jpg` |
| 11 | `ga-xao-sa-ot` | Gà xào sả ớt (kèm cơm) | `/assets/nutrition-hero.jpg` |
| 12 | `canh-bi-do-tom` | Canh bí đỏ nấu tôm (kèm cơm) | `/assets/recipe-salmon.jpg` |
| 13 | `bun-bo-nam-bo` | Bún bò Nam Bộ | `/assets/nutrition-hero.jpg` |
| 14 | `bo-xao-bong-cai` | Bò xào bông cải | `/assets/nutrition-hero.jpg` |
| 15 | `ca-hap-gung-hanh` | Cá hấp gừng hành, rau luộc | `/assets/recipe-salmon.jpg` |
| 16 | `dau-hu-sot-ca-chua` | Đậu hũ sốt cà chua (kèm cơm) | `/assets/recipe-vegan-bowl.jpg` |
| 17 | `canh-chua-chay` | Canh chua chay (kèm cơm) | `/assets/recipe-vegan-bowl.jpg` |
| 18 | `nam-kho-tieu` | Nấm kho tiêu (kèm cơm) | `/assets/recipe-vegan-bowl.jpg` |
| 19 | `com-chien-chay` | Cơm chiên chay rau củ nấm | `/assets/recipe-vegan-bowl.jpg` |
| 20 | `mi-y-sot-bo-bam` | Mì Ý sốt bò bằm | `/assets/nutrition-hero.jpg` |
| 21 | `ga-teriyaki` | Gà teriyaki (kèm cơm) | `/assets/nutrition-hero.jpg` |
| 22 | `com-tron-han-quoc` | Cơm trộn Hàn Quốc (bibimbap) | `/assets/recipe-vegan-bowl.jpg` |
| 23 | `pad-thai-tom` | Pad Thái tôm | `/assets/recipe-salmon.jpg` |
| 24 | `salad-hy-lap` | Salad Hy Lạp phô mai feta | `/assets/recipe-vegan-bowl.jpg` |
| 25 | `goi-cuon-tom-thit` | Gỏi cuốn tôm thịt | `/assets/recipe-salmon.jpg` |
| 26 | `che-dau-den` | Chè đậu đen | `/assets/community-smoothie.jpg` |
| 27 | `sua-chua-nep-cam` | Sữa chua nếp cẩm | `/assets/community-smoothie.jpg` |
| 28 | `sinh-to-bo` | Sinh tố bơ | `/assets/community-smoothie.jpg` |
| 29 | `khoai-lang-luoc` | Khoai lang luộc | `/assets/recipe-oats.jpg` |

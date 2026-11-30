# Hiệu năng: tài nguyên, thời gian phản hồi, thử tải (30/11/2026)

- **Mã nguồn:** `main` tại commit `80452fa`.
- **Máy:** Intel Core i5-1035G1 @ 1,00 GHz (4 nhân / 8 luồng), RAM 15,8 GB, Windows 11 Home 10.0.26200.
- **Docker:** Docker Desktop 28.0.4, Compose 2.34.0; máy ảo Docker có 8 CPU, 7,6 GiB RAM. Ba container `postgres:16-alpine`,
  backend `node:22-alpine`, frontend `nginx:1.27-alpine`, chạy bằng `docker compose up -d`, không giới hạn CPU/RAM.
- **Đường đo:** mọi yêu cầu đi qua nginx của container giao diện (`http://localhost:8080/api/...`), giống đường của người dùng thật,
  kèm `Accept-Encoding: gzip`. Máy tạo tải là chính máy chạy Docker, nên một phần CPU dùng cho công cụ đo.
- **Tài khoản:** `demo@nouri.vn` (8 thực phẩm trong kho, 4 thực đơn). `.env` không có `DEMO_PASSWORD`, nên script tạo token truy cập
  15 phút bằng `JWT_SECRET` đọc từ `.env` trong code, cùng nội dung với `issueAccessToken` (`sub`, `email`); không in khóa hay token.
  Cách này không ghi dữ liệu: không gọi đăng nhập nên không tạo refresh token. Chỉ gọi API GET.

## a. Tài nguyên lúc nghỉ

Ba lần `docker stats --no-stream` liên tiếp cho cùng kết quả (`docker-stats-nghi.txt`):

| Container | CPU | RAM |
|---|---|---|
| backend | 0,00% | 55,6 MiB |
| postgres | 0,00% | 45,7 MiB |
| frontend (nginx) | 0,00% | 7,7 MiB |
| **Tổng** | | **≈ 109 MiB** |

Ba container đã chạy khoảng 6 giờ. Lần đo này không quét hóa đơn; khi Tesseract đã nạp dữ liệu nhận dạng thì RAM backend sẽ cao hơn.

## b. Thời gian phản hồi (tuần tự, 50 lần mỗi API)

Mỗi API được gọi một lần để khởi động (không tính), rồi 50 lần liên tiếp. Thời gian tính từ lúc gửi tới khi nhận hết thân phản hồi.

| API | p50 (ms) | p95 (ms) | max (ms) | Mã trả về | Kích thước thân (sau giải nén) |
|---|---|---|---|---|---|
| `GET /api/health` (không đăng nhập) | 4,0 | 8,8 | 13,3 | 200 | 65 B |
| `GET /api/pantry` | 8,6 | 12,6 | 17,3 | 200 | 3,2 KB |
| `GET /api/meal-plans/:id` (thực đơn mới nhất) | 23,4 | 31,8 | 40,2 | 200 | 62 KB |
| `GET /api/recipes` | 30,0 | 42,8 | 78,4 | 200 | 77 KB |
| `GET /api/recommendations?context=for-you` | 30,2 | 74,7 | 106,5 | 200 | 3,1 KB |
| `GET /api/meal-plans` (danh sách) | 44,7 | 66,3 | 71,1 | 200 | 198 KB |
| `GET /api/dashboard` | 49,6 | 76,6 | 91,3 | 200 | 1,9 KB |

## c. Thử tải (autocannon 7.15.0, mỗi lượt 30 giây)

Không có giới hạn tần suất trên hai API này: không có phản hồi 429 nào. Rate limit không bị tắt.

| API | Kết nối | Yêu cầu/giây (TB) | Tổng yêu cầu | p50 (ms) | p97,5 (ms) | p99 (ms) | max (ms) | Lỗi / timeout / non-2xx |
|---|---|---|---|---|---|---|---|---|
| `GET /api/recipes` | 10 | 27 | 821 | 346 | 526 | 566 | 731 | 0 / 0 / 0 |
| `GET /api/recipes` | 50 | 29 | 872 | 1.685 | 2.146 | 2.306 | 2.582 | 0 / 0 / 0 |
| `GET /api/recipes` | 100 | 30 | 907 | 3.249 | 3.836 | 3.914 | 4.113 | 0 / 0 / 0 |
| `GET /api/recommendations?context=for-you` | 10 | 24 | 720 | 405 | 613 | 685 | 762 | 0 / 0 / 0 |
| `GET /api/recommendations?context=for-you` | 50 | 29 | 858 | 1.756 | 2.219 | 2.285 | 2.430 | 0 / 0 / 0 |
| `GET /api/recommendations?context=for-you` | 100 | 28 | 844 | 3.463 | 4.076 | 4.199 | 4.245 | 0 / 0 / 0 |

**CPU/RAM cao nhất trong lúc tải** (5 mẫu `docker stats --no-stream` mỗi lượt, cách nhau khoảng 5 giây; 100% = một nhân):

| API | Kết nối | backend | postgres | frontend |
|---|---|---|---|---|
| `/api/recipes` | 10 | 362% / 172 MiB | 16% / 69 MiB | 18% / 9 MiB |
| `/api/recipes` | 50 | 404% / 198 MiB | 15% / 68 MiB | 22% / 10 MiB |
| `/api/recipes` | 100 | 389% / 188 MiB | 15% / 68 MiB | 21% / 10 MiB |
| `/api/recommendations` | 10 | 396% / 182 MiB | 16% / 72 MiB | 3% / 9 MiB |
| `/api/recommendations` | 50 | 381% / 193 MiB | 19% / 72 MiB | 3% / 9 MiB |
| `/api/recommendations` | 100 | 355% / 202 MiB | 18% / 72 MiB | 3% / 10 MiB |

**Nhận xét:**
- Cả 6 lượt đều 100% phản hồi 200, không lỗi, không timeout.
- Thông lượng gần như không đổi (24–30 yêu cầu/giây) dù tăng từ 10 lên 100 kết nối, còn độ trễ tăng gần tỉ lệ thuận với số kết nối
  (p50 ≈ số kết nối / thông lượng: 100 / 30 ≈ 3,3 s). Tức là backend đã bão hòa ngay từ 10 kết nối, và các yêu cầu xếp hàng chờ.
- Thông lượng ≈ 1 / thời gian xử lý một yêu cầu tuần tự (p50 ≈ 30 ms ở mục b → khoảng 33 yêu cầu/giây). Giới hạn nằm ở backend
  (một tiến trình Node.js; CPU trên 100% là phần chạy ở luồng phụ, ví dụ engine truy vấn của Prisma và nén gzip), còn PostgreSQL
  và nginx dùng ít CPU.
- RAM backend tăng từ 56 MiB lúc nghỉ lên tối đa khoảng 200 MiB khi tải.
- Điều kiện đo bất lợi: công cụ tạo tải chạy trên cùng máy với Docker, và CPU laptop có xung nhịp cơ bản 1,0 GHz.

## Lệnh đã chạy

```sh
# a. Lúc nghỉ (3 lần)
docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}'

# b. Thời gian phản hồi: script Node (fetch tuần tự, 1 lần khởi động + 50 lần đo mỗi API, token tạo như issueAccessToken)
node latency.cjs        # BASE = http://localhost:8080

# c. Thử tải: mỗi API × 10/50/100 kết nối, 30 giây; token mới cho mỗi lượt; docker stats chạy song song 5 lần mỗi lượt
npx -y autocannon@7.15.0 -c <10|50|100> -d 30 -j \
  -H "Authorization=Bearer <token>" -H "Accept-Encoding=gzip" \
  "http://localhost:8080/api/recipes"          # và /api/recommendations?context=for-you
```

autocannon chỉ chạy tạm qua `npx` (không thêm vào `package.json`). Script đo và kết quả JSON thô nằm ngoài repo, không commit.

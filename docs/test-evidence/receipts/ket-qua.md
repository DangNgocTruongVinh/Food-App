# Kết quả quét hóa đơn

> **Bộ ảnh TỔNG HỢP, không phải hóa đơn thật:** s01–s10 do `backend/scripts/gen-synthetic-receipts.ts` sinh (30/11/2026): in bằng phông đơn cách trên nền trắng, tên IN HOA KHÔNG DẤU có viết tắt, 5–10 dòng hàng mỗi hóa đơn; s02, s05, s08 có dòng hàng tách hai dòng; s03, s07 có `SUA TUOI 180ML x4`; s01, s04, s09 nghiêng 2,5–3,8° và có nhiễu. Đáp án sinh cùng chữ in. Kết quả chỉ phản ánh hóa đơn in rõ, chưa thay được bộ ảnh chụp thật (giấy nhiệt mờ, cong, lóa).

Chạy ngày 2026-11-30 (giờ Việt Nam), 10 đáp án. Lệnh: `npm run eval:receipt -w backend -- --provider tesseract,openai`.
Model đọc ảnh: `gpt-5-mini` — giá tính chi phí: 0.25 USD/1 triệu token vào, 2 USD/1 triệu token ra, 1 USD = 26000 đ (đối chiếu bảng giá của đúng model này).

## Chế độ `tesseract`

10 hóa đơn đọc được.

| Hóa đơn | Dòng đáp án | Dòng đọc được | Ghép được | Tên đúng | Đơn vị đúng | Số lượng đúng | Thời gian (ms) | Token vào/ra, chi phí |
|---|---|---|---|---|---|---|---|---|
| s01 | 10 | 9 | 9 | 7 | 7 | 4 | 2896 |  |
| s02 | 5 | 5 | 5 | 4 | 4 | 4 | 1320 |  |
| s03 | 10 | 10 | 10 | 9 | 9 | 7 | 1534 |  |
| s04 | 10 | 10 | 10 | 8 | 8 | 5 | 1459 |  |
| s05 | 7 | 7 | 7 | 6 | 6 | 5 | 1510 |  |
| s06 | 6 | 6 | 6 | 6 | 6 | 5 | 1374 |  |
| s07 | 10 | 10 | 10 | 7 | 9 | 6 | 1793 |  |
| s08 | 6 | 7 | 6 | 6 | 6 | 4 | 1482 |  |
| s09 | 9 | 8 | 8 | 7 | 8 | 2 | 1191 |  |
| s10 | 7 | 7 | 7 | 7 | 6 | 6 | 1418 |  |

- Đúng dòng: precision 98.7 %, recall 97.5 %, F1 98.1 %
- Trên 80 dòng đáp án: tên đúng 83.8 %, đơn vị đúng 86.3 %, số lượng đúng 60.0 %
- Thời gian trung bình mỗi lần: 1598 ms
- Chi phí: 0 (đọc trên máy chủ, chỉ tốn CPU)

## Chế độ `openai` (model `gpt-5-mini`)

10 hóa đơn đọc được.

| Hóa đơn | Dòng đáp án | Dòng đọc được | Ghép được | Tên đúng | Đơn vị đúng | Số lượng đúng | Thời gian (ms) | Token vào/ra, chi phí |
|---|---|---|---|---|---|---|---|---|
| s01 | 10 | 10 | 10 | 8 | 8 | 6 | 23481 | 1139/1857 token, 104 đ |
| s02 | 5 | 5 | 5 | 4 | 5 | 5 | 15715 | 1007/1450 token, 82 đ |
| s03 | 10 | 10 | 10 | 9 | 10 | 9 | 16415 | 1079/1583 token, 89 đ |
| s04 | 10 | 10 | 10 | 8 | 9 | 8 | 19031 | 1139/1685 token, 95 đ |
| s05 | 7 | 7 | 7 | 6 | 7 | 7 | 20038 | 1151/1716 token, 97 đ |
| s06 | 6 | 6 | 6 | 6 | 6 | 6 | 17764 | 983/1441 token, 81 đ |
| s07 | 10 | 10 | 10 | 7 | 6 | 6 | 18818 | 1079/1815 token, 101 đ |
| s08 | 6 | 6 | 6 | 6 | 5 | 5 | 12093 | 1127/1008 token, 60 đ |
| s09 | 9 | 9 | 9 | 8 | 9 | 8 | 20007 | 1175/1749 token, 99 đ |
| s10 | 7 | 7 | 7 | 7 | 6 | 6 | 12143 | 1007/1065 token, 62 đ |

- Đúng dòng: precision 100.0 %, recall 100.0 %, F1 100.0 %
- Trên 80 dòng đáp án: tên đúng 86.3 %, đơn vị đúng 88.8 %, số lượng đúng 82.5 %
- Thời gian trung bình mỗi lần: 17551 ms
- Token trung bình mỗi lần: vào 1089, ra 1537
- Chi phí trung bình mỗi lần: 0.00335 USD ≈ 87 đ

Ghép dòng theo độ giống tên (bỏ dấu) ≥ 0,5; tên đúng = trùng hẳn sau khi bỏ dấu; đơn vị đúng = cùng nhóm quy đổi; số lượng đúng = lệch ≤ 1 %.

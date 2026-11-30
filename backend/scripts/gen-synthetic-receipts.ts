import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// SCRIPT TẠM (không commit): sinh 10 hóa đơn TỔNG HỢP s01–s10 (ảnh + đáp án) để đo eval:receipt khi chưa có hóa đơn thật.
// Đáp án sinh cùng lúc với chữ in trên ảnh nên khớp đúng nội dung. Hạt ngẫu nhiên cố định → chạy lại ra cùng bộ ảnh.
//   npx tsx scripts/gen-synthetic-receipts.ts

type Unit = "G" | "KG" | "ML" | "L" | "ITEM" | "PACKAGE";
// weighed: cân theo kg (SL in dạng 0,512); pack: mỗi đơn vị bán chứa `amount` `unit` (đáp án ghi tổng lượng = SL × amount).
type Product = { printed: string; name: string; price: number; weighed?: boolean; amount?: number; unit: Unit };

const PRODUCTS: Product[] = [
  { printed: "THIT HEO XAY", name: "Thịt heo xay", price: 129_000, weighed: true, unit: "KG" },
  { printed: "TH.HEO BA CHI", name: "Thịt heo ba chỉ", price: 159_000, weighed: true, unit: "KG" },
  { printed: "THIT BO THAN", name: "Thịt bò", price: 279_000, weighed: true, unit: "KG" },
  { printed: "UC GA PL", name: "Ức gà", price: 89_000, weighed: true, unit: "KG" },
  { printed: "CA HOI PHI LE", name: "Cá hồi", price: 459_000, weighed: true, unit: "KG" },
  { printed: "CA LOC LAM SACH", name: "Cá lóc", price: 99_000, weighed: true, unit: "KG" },
  { printed: "TOM SU", name: "Tôm sú", price: 289_000, weighed: true, unit: "KG" },
  { printed: "CA CHUA", name: "Cà chua", price: 32_000, weighed: true, unit: "KG" },
  { printed: "KHOAI LANG", name: "Khoai lang", price: 28_000, weighed: true, unit: "KG" },
  { printed: "BI DO", name: "Bí đỏ", price: 22_000, weighed: true, unit: "KG" },
  { printed: "CA ROT DL", name: "Cà rốt", price: 25_000, weighed: true, unit: "KG" },
  { printed: "BONG CAI XANH", name: "Bông cải xanh", price: 49_000, weighed: true, unit: "KG" },
  { printed: "TRUNG GA H10", name: "Trứng gà", price: 32_000, amount: 10, unit: "ITEM" },
  { printed: "RAU MUONG BO", name: "Rau muống", price: 8_000, amount: 1, unit: "ITEM" },
  { printed: "HANH LA", name: "Hành lá", price: 5_000, amount: 1, unit: "ITEM" },
  { printed: "DAU HU TRANG 300G", name: "Đậu hũ", price: 12_000, amount: 300, unit: "G" },
  { printed: "NUOC MAM 500ML", name: "Nước mắm", price: 45_000, amount: 500, unit: "ML" },
  { printed: "NUOC TUONG 500ML", name: "Nước tương", price: 21_000, amount: 500, unit: "ML" },
  { printed: "DAU AN 1L", name: "Dầu ăn", price: 52_000, amount: 1, unit: "L" },
  { printed: "DUONG TL 1KG", name: "Đường", price: 27_000, amount: 1, unit: "KG" },
  { printed: "MUOI I-OT 500G", name: "Muối", price: 6_000, amount: 500, unit: "G" },
  { printed: "GAO ST25 5KG", name: "Gạo", price: 185_000, amount: 5, unit: "KG" },
  { printed: "BANH PHO 500G", name: "Bánh phở", price: 18_000, amount: 500, unit: "G" },
  { printed: "NAM ROM 200G", name: "Nấm rơm", price: 24_000, amount: 200, unit: "G" },
  { printed: "SUA CHUA 100G x4", name: "Sữa chua", price: 28_000, amount: 400, unit: "G" },
];
const MILK: Product = { printed: "SUA TUOI 180ML x4", name: "Sữa tươi", price: 34_000, amount: 720, unit: "ML" };

const STORES = ["SIEU THI MAU AN PHAT", "CUA HANG THUC PHAM XANH", "SIEU THI MAU BINH MINH", "MINI MART MAU 24H"];
const WIDTH_CHARS = 46;
const FONT_SIZE = 22;
const CHAR_W = FONT_SIZE * 0.55; // Consolas: bề rộng ký tự ≈ 0,55 cỡ chữ
const LINE_H = 32;

// mulberry32: ngẫu nhiên có hạt, để bộ ảnh tái lập được.
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const money = (value: number) => Math.round(value).toLocaleString("de-DE"); // 15.000
const kg = (value: number) => value.toFixed(3).replace(".", ",");          // 0,512
const pad = (left: string, right: string, width = WIDTH_CHARS) => left + " ".repeat(Math.max(1, width - left.length - right.length)) + right;
const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

type Receipt = { id: string; lines: string[]; answer: object; tilt: number; noisy: boolean };

function buildReceipt(index: number): Receipt {
  const random = rng(20261130 + index);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const id = `s${String(index).padStart(2, "0")}`;
  const store = STORES[index % STORES.length];
  const splitStyle = [2, 5, 8].includes(index);           // 3 hóa đơn: tên một dòng, số ở dòng dưới
  const hasMilk = [3, 7].includes(index);                  // 2 hóa đơn có "SUA TUOI 180ML x4"
  const count = 5 + Math.floor(random() * 8);              // 5–12 dòng hàng
  const pool = [...PRODUCTS];
  const chosen: Product[] = [];
  while (chosen.length < count - (hasMilk ? 1 : 0)) chosen.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  if (hasMilk) chosen.splice(Math.floor(random() * (chosen.length + 1)), 0, MILK);

  const day = 1 + Math.floor(random() * 29);
  const lines = [
    store.padStart(Math.floor((WIDTH_CHARS + store.length) / 2)),
    `DC: ${10 + index} DUONG SO ${index}, Q.${1 + (index % 7)}, TP.HCM`,
    "HOA DON BAN LE",
    `Ngay: ${String(day).padStart(2, "0")}/11/2026 ${String(8 + index).padStart(2, "0")}:${String(10 + index * 4).padStart(2, "0")}  Quay: 0${1 + (index % 4)}`,
    "-".repeat(WIDTH_CHARS),
    "TEN HANG              SL   DON GIA   T.TIEN",
    "-".repeat(WIDTH_CHARS),
  ];
  const items: object[] = [];
  let total = 0;
  let discountDone = false;
  for (const product of chosen) {
    const quantity = product.weighed ? Math.round((0.2 + random() * 1.1) * 1000) / 1000 : 1 + Math.floor(random() * (product.amount && product.amount >= 100 ? 2 : 3));
    const lineTotal = Math.round(quantity * product.price);
    const qtyText = product.weighed ? kg(quantity) : String(quantity);
    const numbers = `${qtyText.padStart(6)} ${money(product.price).padStart(9)} ${money(lineTotal).padStart(9)}`;
    if (splitStyle && random() < 0.6) {
      lines.push(product.printed, pad("", numbers));
    } else {
      if (product.printed.length > WIDTH_CHARS - numbers.length - 1) throw new Error(`Tên bị cắt: ${product.printed}`);
      lines.push(pad(product.printed, numbers));
    }
    total += lineTotal;
    items.push({
      name: product.name,
      quantity: product.weighed ? quantity : Math.round(quantity * (product.amount ?? 1) * 1000) / 1000,
      unit: product.unit,
      price: lineTotal,
    });
    if (!discountDone && random() < 0.3) {
      const discount = Math.round((lineTotal * 0.1) / 1000) * 1000 || 1000;
      lines.push(pad("  GIAM GIA KM", `-${money(discount)}`));
      total -= discount;
      discountDone = true;
    }
  }
  if (!discountDone) {
    lines.push(pad("GIAM GIA HOA DON", "-5.000"));
    total -= 5000;
  }
  lines.push(pad("TUI NILON", `1 ${money(500).padStart(9)} ${money(500).padStart(9)}`));
  total += 500;
  const paid = Math.ceil(total / 50_000) * 50_000 + (index % 2 ? 50_000 : 0);
  lines.push(
    "-".repeat(WIDTH_CHARS),
    pad("TONG CONG", money(total)),
    pad("VAT 8% (DA GOM)", money(Math.round((total * 8) / 108))),
    pad("TIEN KHACH DUA", money(paid)),
    pad("TIEN THOI", money(paid - total)),
    "-".repeat(WIDTH_CHARS),
    "  CAM ON QUY KHACH - HEN GAP LAI",
    "(HOA DON TONG HOP DE KIEM THU)",
  );
  const answer = {
    id, kind: "receipt", store,
    note: "TỔNG HỢP: hóa đơn do script gen-synthetic-receipts.ts sinh ra, không phải hóa đơn thật."
      + (splitStyle ? " Có dòng hàng tách hai dòng." : "") + (hasMilk ? " Có quy cách SUA TUOI 180ML x4." : ""),
    items,
    ignored: ["GIAM GIA", "TUI NILON", "TONG CONG", "VAT 8%", "TIEN KHACH DUA", "TIEN THOI"],
  };
  return { id, lines, answer, tilt: [1, 4, 9].includes(index) ? [2.5, -3.2, 3.8][[1, 4, 9].indexOf(index)] : 0, noisy: [1, 4, 9].includes(index) };
}

async function render({ lines, tilt, noisy }: Receipt, seed: number) {
  const width = Math.ceil(WIDTH_CHARS * CHAR_W + 60);
  const height = lines.length * LINE_H + 60;
  const text = lines.map((line, i) => `<text x="30" y="${50 + i * LINE_H}" xml:space="preserve">${escapeXml(line)}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#fff"/>`
    + `<g font-family="Consolas, Courier New, monospace" font-size="${FONT_SIZE}" fill="#1a1a1a">${text}</g></svg>`;
  let image = sharp(Buffer.from(svg)).flatten({ background: "#ffffff" }).greyscale();
  if (noisy) {
    const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
    const random = rng(seed);
    for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, data[i] + Math.round((random() - 0.5) * 70) - 12));
    image = sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).blur(0.6);
  }
  if (tilt) image = sharp(await image.png().toBuffer()).rotate(tilt, { background: "#f4f4f2" });
  return image.jpeg({ quality: 88 }).toBuffer();
}

async function main() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), "../../docs/test-evidence/receipts");
  for (let index = 1; index <= 10; index++) {
    const receipt = buildReceipt(index);
    writeFileSync(join(dir, `${receipt.id}.jpg`), await render(receipt, 99 + index));
    writeFileSync(join(dir, `${receipt.id}.json`), `${JSON.stringify(receipt.answer, null, 2)}\n`);
    writeFileSync(join(dir, `${receipt.id}.txt`), `${receipt.lines.join("\n")}\n`); // chữ đã in, để đo riêng bộ phân tích (--parser-only)
    console.log(`${receipt.id}: ${(receipt.answer as { items: unknown[] }).items.length} dòng hàng${receipt.tilt ? `, nghiêng ${receipt.tilt}°, nhiễu` : ""}`);
  }
}

void main();

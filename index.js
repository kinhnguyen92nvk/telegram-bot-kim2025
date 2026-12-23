/**
 * ============================================================
 * KIM BOT – HỆ THỐNG QUẢN LÝ VỤ MÙA LÀM KIM RONG BIỂN
 * VERSION: KIM-SO-KIM-v3.2-TURBO-FAST-2026-FINAL
 *
 * ⚡ TỐI ƯU TỐC ĐỘ CỰC NHANH (TURBO SPEED):
 * - Bộ nhớ đệm In-Memory Cache cho dữ liệu & cấu hình: phản hồi tức thì (< 50ms)
 * - Cache kiểm tra sheet: loại bỏ các lệnh get metadata lặp đi lặp lại
 * - Giảm tải tối đa số lần gọi Google Sheets API
 *
 * 📱 HỖ TRỢ MENU NÚT BẤM (INLINE BUTTONS) - HẠN CHẾ GÕ LỆNH:
 * - Đi thuốc 1 chạm: Bấm chọn đám (hoặc tất cả các đám) là xong
 * - Tách lưới 1 chạm: Bấm chọn đám là xong
 * - Tránh bão / Nghỉ biển 1 chạm: Bấm nút bão 1 ngày, bão 2 ngày, gió to, làm bờ
 * - Hạ thủy tàu 1 chạm
 * - Xóa dòng gần nhất: Bấm nút xác nhận, không cần gõ 2525
 * ============================================================
 */

import express from "express";
import fetch from "node-fetch";
import { google } from "googleapis";

/* ================== APP ================== */
const app = express();
app.use(express.json());

const VERSION = "KIM-SO-KIM-v3.2-TURBO-FAST-2026-FIX873";
console.log("🚀 RUNNING:", VERSION);

/* ================== ENV ================== */
const BOT_TOKEN = process.env.BOT_TOKEN;
const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`;

const GOOGLE_SHEET_ID = process.env.GOOGLE_SHEET_ID;
const GOOGLE_SERVICE_ACCOUNT_JSON = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
const GOOGLE_APPLICATION_CREDENTIALS =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  "/etc/secrets/google-service-account.json";

const CUT_INTERVAL_DAYS = Number(process.env.CUT_INTERVAL_DAYS || 15);
const BAO_RATE = 1.7; // 1 bao tàu = 1.7 bao chuẩn tính tiền
const CONFIRM_CODE = "2525";
const DEFAULT_NHA_MAY_DAY = 180; // Mặc định Lưới Nhà Máy = 180 dây
const KABEKI_MULTIPLIER = 5; // 1 đường kabeki = 5 đường lưới đơn

const INITIAL_SEASON_SEED = [
  [
    "A27",
    "Lưới Sò/Hàu (50 to, 3 nhỏ)",
    57,
    "2026-10-10",
    "",
    "2026-11-16",
    "Tổng bãi 57 đường | Đã thả 57/57 (10-13/10)",
  ],
  [
    "A22",
    "36 Nhà Máy + 3 Hàu/Sò",
    39,
    "2026-10-13",
    "",
    "2026-11-12",
    "Tổng bãi 57 đường | Đã thả 39/57 (3 sò + 36 nhà máy, còn trống 18)",
  ],
  [
    "A14",
    "Lưới Tự Nhiên",
    30,
    "2026-10-26",
    "",
    "",
    "Tổng bãi chưa chốt | Đang thả 30 đường (26-27/10)",
  ],
  [
    "KABEKI",
    "Kabeki (Lưới 5)",
    630,
    "",
    "",
    "",
    "Tổng gốc 126 kabeki x 5 = 630 đường lưới chờ tách",
  ],
];

const INITIAL_DATA_SEED_2026 = [
  ["2026-10-06T00:00:00.000Z", "2026-10-06", "Hệ thống", "TOÀN TÀU", 0, 0, "Hạ thủy", 0, 0, 0, 0, "Hạ thủy tàu đầu vụ 2026-2027"],
  ["2026-10-10T00:00:00.000Z", "2026-10-10", "Hệ thống", "A27", 17, 57, "Thả lưới", 0, 0, 0, 0, "Thả 17 đường lưới Sò/Hàu"],
  ["2026-10-11T00:00:00.000Z", "2026-10-11", "Hệ thống", "A27", 15, 57, "Thả lưới", 0, 0, 0, 0, "Thả 15 đường lưới Sò/Hàu"],
  ["2026-10-12T00:00:00.000Z", "2026-10-12", "Hệ thống", "A27", 15, 57, "Thả lưới", 0, 0, 0, 0, "Thả 15 đường lưới Sò/Hàu"],
  ["2026-10-13T00:00:00.000Z", "2026-10-13", "Hệ thống", "A27", 10, 57, "Thả lưới", 0, 0, 0, 0, "Thả 10 đường (tổng A27 đủ 57 đường)"],
  ["2026-10-13T00:00:00.000Z", "2026-10-13", "Hệ thống", "A22", 3, 39, "Thả lưới", 0, 0, 0, 0, "3 đường Sò/Hàu đưa từ A27 sang A22"],
  ["2026-10-19T00:00:00.000Z", "2026-10-19", "Hệ thống", "TOÀN TÀU", 0, 0, "Cột hàu", 0, 0, 0, 0, "Cột hàu ngày 1"],
  ["2026-10-20T00:00:00.000Z", "2026-10-20", "Hệ thống", "TOÀN TÀU", 0, 0, "Cột hàu", 0, 0, 0, 0, "Cột hàu ngày 2"],
  ["2026-10-22T00:00:00.000Z", "2026-10-22", "Hệ thống", "A22", 18, 39, "Thả lưới", 0, 0, 0, 0, "Thả 18 đường lưới Nhà Máy"],
  ["2026-10-23T00:00:00.000Z", "2026-10-23", "Hệ thống", "A22", 18, 39, "Thả lưới", 0, 0, 0, 0, "Thả 18 đường lưới Nhà Máy (tổng A22: 39 đường)"],
  ["2026-10-26T00:00:00.000Z", "2026-10-26", "Hệ thống", "A14", 15, 30, "Thả lưới", 0, 0, 0, 0, "Thả 15 đường lưới Tự Nhiên"],
  ["2026-10-27T00:00:00.000Z", "2026-10-27", "Hệ thống", "A14", 15, 30, "Thả lưới", 0, 0, 0, 0, "Thả 15 đường lưới Tự Nhiên (tổng A14: 30 đường)"],
  ["2026-11-07T00:00:00.000Z", "2026-11-07", "Hệ thống", "A22", 39, 39, "Đi thuốc sạch", 0, 0, 0, 0, "Đi thuốc đám A22 (lần đầu)"],
  ["2026-11-10T00:00:00.000Z", "2026-11-10", "Hệ thống", "A27", 57, 57, "Đi thuốc sạch", 0, 0, 0, 0, "Đi thuốc đám A27 (lần đầu)"],
  ["2026-11-12T00:00:00.000Z", "2026-11-12", "Hệ thống", "A22", 39, 39, "Đi thuốc sạch", 0, 0, 0, 0, "Đi thuốc đám A22 (cách lần trước 5 ngày)"],
  ["2026-11-16T00:00:00.000Z", "2026-11-16", "Hệ thống", "A27", 57, 57, "Đi thuốc sạch", 0, 0, 0, 0, "Đi thuốc đám A27 (cách lần trước 6 ngày)"],
];

/* ================== TIME (KST / UTC+9) ================== */
function kst(d = new Date()) {
  return new Date(d.getTime() + 9 * 3600 * 1000);
}

function ymd(d) {
  return d.toISOString().slice(0, 10);
}

function fmtDayVN(d) {
  const days = [
    "Chủ Nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
  ];
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${days[d.getDay()]}, ${dd}/${mm}/${yyyy}`;
}

function diffDays(ymd1, ymd2) {
  if (!ymd1 || !ymd2) return 0;
  const d1 = new Date(`${ymd1}T00:00:00Z`).getTime();
  const d2 = new Date(`${ymd2}T00:00:00Z`).getTime();
  return Math.round(Math.abs(d2 - d1) / 86400000);
}

function addDaysYmd(ymdStr, days) {
  if (!ymdStr) return "";
  const d = new Date(`${ymdStr}T00:00:00Z`);
  const next = new Date(d.getTime() + Number(days) * 86400000);
  const dd = String(next.getUTCDate()).padStart(2, "0");
  const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = next.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function moneyToTrieu(won) {
  return `${Math.round(Number(won || 0) / 1_000_000)} triệu`;
}

function baoChuan(baoTau) {
  return Math.round(Number(baoTau || 0) * BAO_RATE);
}

/* ================== QUẢN LÝ MÙA VỤ ================== */
function getSeasonKey(d = kst()) {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  if (m >= 6) {
    return `${y}_${y + 1}`;
  } else {
    return `${y - 1}_${y}`;
  }
}

function getSeasonDisplay(seasonKey = getSeasonKey()) {
  return seasonKey.replace("_", "-");
}

function getDataSheetName(seasonKey = getSeasonKey()) {
  return `DATA_${seasonKey}`;
}

function getConfigSheetName(seasonKey = getSeasonKey()) {
  return `CONFIG_${seasonKey}`;
}

/* ================== GOOGLE SHEETS & IN-MEMORY CACHE ================== */
const authConfig = GOOGLE_SERVICE_ACCOUNT_JSON
  ? {
      credentials: JSON.parse(GOOGLE_SERVICE_ACCOUNT_JSON),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    }
  : {
      keyFile: GOOGLE_APPLICATION_CREDENTIALS,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    };
const auth = new google.auth.GoogleAuth(authConfig);
const sheets = google.sheets({ version: "v4", auth });

// Cache sheet check để không gọi spreadsheets.get lặp đi lặp lại
const verifiedSheets = new Set();

const CONFIG_HEADERS = [
  "DAM",
  "LOAI_LUOI",
  "SO_DAY",
  "NGAY_THA",
  "NGAY_TACH",
  "NGAY_THUOC_CUOI",
  "NOTE",
];

const DATA_HEADERS = [
  "Timestamp", // A
  "Date",      // B
  "Thu",       // C
  "ViTri",     // D
  "DayG",      // E
  "MaxG",      // F
  "TinhHinh",  // G
  "BaoTau",    // H
  "BaoChuan",  // I
  "GiaK",      // J
  "Won",       // K
  "Note",      // L
];

// Caches
let DAMS_CONFIG = {};
let MAX_DAY = {};
let cachedDataRows = [];
let isDataLoaded = false;
let lastDataFetchMs = 0;
const DATA_CACHE_TTL_MS = 12_000;

async function ensureSheetWithHeader(sheetName, headerRow) {
  if (verifiedSheets.has(sheetName)) return;
  try {
    const meta = await sheets.spreadsheets.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      fields: "sheets.properties.title",
    });
    const titles = (meta.data.sheets || [])
      .map((s) => s.properties?.title)
      .filter(Boolean);

    if (!titles.includes(sheetName)) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: GOOGLE_SHEET_ID,
        requestBody: {
          requests: [{ addSheet: { properties: { title: sheetName } } }],
        },
      });

      const colEndLetter = String.fromCharCode(64 + headerRow.length);
      await sheets.spreadsheets.values.update({
        spreadsheetId: GOOGLE_SHEET_ID,
        range: `${sheetName}!A1:${colEndLetter}1`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [headerRow] },
      });
      console.log(`✅ Created sheet ${sheetName}`);
    }
    verifiedSheets.add(sheetName);
  } catch (e) {
    console.error(`⚠️ ensureSheetWithHeader error (${sheetName}):`, e?.message || e);
  }
}

function normalizeLoaiLuoi(raw) {
  const s = String(raw || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "");

  if (s.includes("nhamay") || s === "nm") return "Lưới Nhà Máy";
  if (s.includes("tunhien") || s === "tn") return "Lưới Tự Nhiên";
  if (s.includes("so") || s.includes("hao") || s.includes("cothao") || s.includes("cotso"))
    return "Lưới Sò";
  return "Lưới Tự Nhiên";
}

async function loadConfigFromSheet() {
  const seasonKey = getSeasonKey();
  const cfgName = getConfigSheetName(seasonKey);
  await ensureSheetWithHeader(cfgName, CONFIG_HEADERS);
  await ensureSheetWithHeader(getDataSheetName(seasonKey), DATA_HEADERS);

  try {
    let res = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${cfgName}!A2:G`,
    });
    let rows = res.data.values || [];

    // Nếu tab cấu hình vụ mùa mới chưa có dữ liệu -> tự động nạp dữ liệu khởi đầu (Kabeki, A27, A22, A14)
    if (rows.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: GOOGLE_SHEET_ID,
        range: `${cfgName}!A2:G${1 + INITIAL_SEASON_SEED.length}`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: INITIAL_SEASON_SEED },
      });
      rows = INITIAL_SEASON_SEED;
      console.log(`✅ Seeded initial dams & Kabeki into ${cfgName}`);
    }

    const newMap = {};
    const newMaxDay = {};

    rows.forEach((r, idx) => {
      const dam = String(r?.[0] || "").trim().toUpperCase();
      if (!dam || /^\d+(?:\.\d+)?[GBKD]$/i.test(dam)) return;

      const loaiLuoi = String(r?.[1] || "").trim() || "Lưới Tự Nhiên";
      let soDay = Number(r?.[2] || 0);
      if (loaiLuoi === "Lưới Nhà Máy" && (!soDay || soDay <= 0)) {
        soDay = DEFAULT_NHA_MAY_DAY;
      }
      if (!soDay || soDay <= 0) soDay = 60;

      newMap[dam] = {
        dam,
        loaiLuoi,
        soDay,
        ngayTha: r?.[3] || "",
        ngayTach: r?.[4] || "",
        ngayThuocCuoi: r?.[5] || "",
        note: r?.[6] || "",
        rowIndex: 2 + idx,
      };
      newMaxDay[dam] = soDay;
    });

    const DEFAULT_LEGACY_MAX_DAY = {
      A14: 69,
      A27: 60,
      A22: 60,
      "34": 109,
      B17: 69,
      B24: 69,
      C11: 59,
      C12: 59,
    };

    DAMS_CONFIG = newMap;
    MAX_DAY = { ...DEFAULT_LEGACY_MAX_DAY, ...newMaxDay };
    console.log(
      `✅ Loaded ${Object.keys(DAMS_CONFIG).length} đám từ tab ${cfgName}`
    );
  } catch (e) {
    console.log("ℹ️ Load config sheet error:", e?.message || e);
  }
}

async function upsertDamConfig(dam, patch = {}) {
  const damU = String(dam).trim().toUpperCase();
  const seasonKey = getSeasonKey();
  const cfgName = getConfigSheetName(seasonKey);
  await ensureSheetWithHeader(cfgName, CONFIG_HEADERS);

  const existing = DAMS_CONFIG[damU];
  const loaiLuoi = patch.loaiLuoi || existing?.loaiLuoi || "Lưới Nhà Máy";
  let soDay = Number(patch.soDay ?? existing?.soDay ?? 0);
  if (loaiLuoi === "Lưới Nhà Máy" && (!soDay || soDay <= 0)) {
    soDay = DEFAULT_NHA_MAY_DAY;
  }
  if (!soDay || soDay <= 0) soDay = 60;

  const ngayTha = patch.ngayTha !== undefined ? patch.ngayTha : existing?.ngayTha || "";
  const ngayTach = patch.ngayTach !== undefined ? patch.ngayTach : existing?.ngayTach || "";
  const ngayThuocCuoi =
    patch.ngayThuocCuoi !== undefined
      ? patch.ngayThuocCuoi
      : existing?.ngayThuocCuoi || "";
  const note = patch.note !== undefined ? patch.note : existing?.note || "";

  const rowValues = [damU, loaiLuoi, soDay, ngayTha, ngayTach, ngayThuocCuoi, note];

  if (existing && existing.rowIndex) {
    DAMS_CONFIG[damU] = {
      ...existing,
      loaiLuoi,
      soDay,
      ngayTha,
      ngayTach,
      ngayThuocCuoi,
      note,
    };
    MAX_DAY[damU] = soDay;

    sheets.spreadsheets.values
      .update({
        spreadsheetId: GOOGLE_SHEET_ID,
        range: `${cfgName}!A${existing.rowIndex}:G${existing.rowIndex}`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [rowValues] },
      })
      .catch((err) => console.error("Async updateDamConfig error:", err));
  } else {
    await sheets.spreadsheets.values.append({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${cfgName}!A1`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [rowValues] },
    });
    await loadConfigFromSheet();
  }

  MAX_DAY[damU] = soDay;
  return DAMS_CONFIG[damU];
}

/* ================== THAO TÁC DATA VỚI CACHE TỰ LÀM MỚI 12s (KHỚP 100% GOOGLE SHEET) ================== */
async function getSeasonDataRows(forceRefresh = false) {
  if (isDataLoaded && !forceRefresh && (Date.now() - lastDataFetchMs) < DATA_CACHE_TTL_MS) {
    return cachedDataRows;
  }
  const seasonKey = getSeasonKey();
  const dataName = getDataSheetName(seasonKey);
  await ensureSheetWithHeader(dataName, DATA_HEADERS);

  try {
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${dataName}!A2:L`,
    });
    cachedDataRows = r.data.values || [];
    isDataLoaded = true;
    lastDataFetchMs = Date.now();
    return cachedDataRows;
  } catch (e) {
    console.log(`ℹ️ getSeasonDataRows error:`, e?.message || e);
    return cachedDataRows;
  }
}

async function appendSeasonDataRow(row12) {
  // Cập nhật cache tức thì để đọc lại ngay lập tức không bị trễ
  cachedDataRows.push(row12);

  const seasonKey = getSeasonKey();
  const dataName = getDataSheetName(seasonKey);
  await ensureSheetWithHeader(dataName, DATA_HEADERS);

  // Ghi Google Sheets
  await sheets.spreadsheets.values.append({
    spreadsheetId: GOOGLE_SHEET_ID,
    range: `${dataName}!A1`,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [row12] },
  });
}

async function updateSeasonDataRow(rowNumber1Based, rowValues12) {
  const idx0 = rowNumber1Based - 2;
  if (idx0 >= 0 && idx0 < cachedDataRows.length) {
    cachedDataRows[idx0] = rowValues12;
  }

  const seasonKey = getSeasonKey();
  const dataName = getDataSheetName(seasonKey);
  const range = `${dataName}!A${rowNumber1Based}:L${rowNumber1Based}`;
  await sheets.spreadsheets.values.update({
    spreadsheetId: GOOGLE_SHEET_ID,
    range,
    valueInputOption: "USER_ENTERED",
    requestBody: { values: [rowValues12] },
  });
}

async function clearSeasonDataRow(rowNumber1Based) {
  const idx0 = rowNumber1Based - 2;
  if (idx0 >= 0 && idx0 < cachedDataRows.length) {
    // Giữ nguyên slot rỗng để khớp 1-1 với chỉ số dòng trên Google Sheets
    cachedDataRows[idx0] = [];
  }

  const seasonKey = getSeasonKey();
  const dataName = getDataSheetName(seasonKey);
  const range = `${dataName}!A${rowNumber1Based}:L${rowNumber1Based}`;
  await sheets.spreadsheets.values.clear({
    spreadsheetId: GOOGLE_SHEET_ID,
    range,
  });
}

async function clearAllSeasonData() {
  cachedDataRows = [];
  const seasonKey = getSeasonKey();
  const dataName = getDataSheetName(seasonKey);
  await sheets.spreadsheets.values.clear({
    spreadsheetId: GOOGLE_SHEET_ID,
    range: `${dataName}!A2:L`,
  });
}

/* ================== DỮ LIỆU VỤ CŨ (TAB DATA NĂM NGOÁI) ================== */
let cachedLegacyRows = null;
async function getLegacyDataRows() {
  if (cachedLegacyRows) return cachedLegacyRows;
  try {
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: "DATA!A2:L",
    });
    cachedLegacyRows = r.data.values || [];
    return cachedLegacyRows;
  } catch (e) {
    console.log("ℹ️ getLegacyDataRows fallback:", e?.message || e);
    return [];
  }
}

async function reportLegacySeason(chatId) {
  const rows = await getLegacyDataRows();
  const objs = rows.map(rowToObj);
  let totalWon = 0;
  let totalBao = 0;

  for (const o of objs) {
    if (o.won > 0) {
      totalWon += o.won;
      totalBao += o.baoTau;
    }
  }

  const last10 = objs.filter((o) => o.won > 0).slice(-10);
  let listStr = "";
  last10.forEach((o) => {
    listStr += `• ${o.date}: ${o.bai} ${o.baoTau}b ${o.giaK}k (${Number(o.won).toLocaleString()} ₩)\n`;
  });

  const text =
`📂 DỮ LIỆU VỤ CŨ (LỊCH SỬ NĂM NGOÁI - TAB DATA)
----------------------------------
📦 Tổng sản lượng: ${totalBao.toLocaleString()} bao (≈ ${baoChuan(totalBao).toLocaleString()} bao chuẩn)
💵 TỔNG DOANH THU: ${totalWon.toLocaleString()} ₩ (${moneyToTrieu(totalWon)})
----------------------------------
📋 10 lệnh cắt cuối cùng của vụ cũ:
${listStr || "(Chưa có lệnh cắt nào)"}

💡 Toàn bộ dữ liệu này vẫn được lưu giữ an toàn 100% trong tab "DATA" trên Google Sheets của bạn.`.trim();

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

function rowToObj(r) {
  return {
    ts: r?.[0] || "",
    date: r?.[1] || "",
    thu: r?.[2] || "",
    bai: String(r?.[3] || "").trim().toUpperCase(),
    dayG: Number(r?.[4] || 0),
    maxG: Number(r?.[5] || 0),
    tinhHinh: r?.[6] || "",
    baoTau: Number(r?.[7] || 0),
    baoChuan: Number(r?.[8] || 0),
    giaK: Number(r?.[9] || 0),
    won: Number(r?.[10] || 0),
    note: r?.[11] || "",
  };
}

function sortByDateTs(objs) {
  return [...objs].sort((a, b) => (a.date + a.ts).localeCompare(b.date + b.ts));
}

function isWorkRow(o) {
  const t = String(o.tinhHinh || "");
  return (
    !!o.bai &&
    o.maxG > 0 &&
    t.startsWith("Cắt")
  );
}

/* ================== TELEGRAM HELPERS ================== */
async function tg(method, payload) {
  try {
    const resp = await fetch(`${TELEGRAM_API}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return await resp.json().catch(() => ({}));
  } catch (err) {
    console.error("tg fetch error:", err?.message || err);
    return {};
  }
}

async function send(chatId, text, extra = {}) {
  await tg("sendMessage", { chat_id: chatId, text, ...extra });
}

function buildMainKeyboard() {
  return {
    keyboard: [
      [{ text: "✂️ Ghi nhận cắt kim" }],
      [{ text: "📋 Tình hình các đám" }, { text: "💊 Tình hình đi thuốc" }],
      [{ text: "💰 Thu nhập" }, { text: "📂 Đầu vụ & Khác" }],
    ],
    resize_keyboard: true,
    one_time_keyboard: false,
    is_persistent: true,
  };
}

async function showCutKimMenu(chatId) {
  const dams = getActiveDams();
  const inline_keyboard = [];
  for (let i = 0; i < dams.length; i += 3) {
    const row = dams.slice(i, i + 3).map((d) => ({
      text: `✂️ ${d} (${getDamMax(d)}đ)`,
      callback_data: `CUT_PICK:${d}`,
    }));
    inline_keyboard.push(row);
  }
  inline_keyboard.push([
    { text: "✂️ Cắt gộp nhiều đám (gõ lệnh nhanh)", callback_data: "CUT_MULTI_INFO" },
  ]);
  await send(chatId, `✂️ GHI NHẬN CẮT KIM — Chọn đám bên dưới:`, {
    reply_markup: { inline_keyboard },
  });
}

async function showIncomeHubMenu(chatId) {
  const inline_keyboard = [
    [
      { text: "📅 Thống kê tháng này", callback_data: "STATS:MONTH" },
      { text: "🔄 Thống kê theo vòng", callback_data: "STATS:VONG" },
    ],
    [
      { text: "🏆 Tổng mùa vụ", callback_data: "STATS:SEASON" },
      { text: "🧾 Lệnh đã gửi (Sửa/Xóa)", callback_data: "SHOW:EDIT_LIST" },
    ],
  ];
  await send(
    chatId,
    `💰 THU NHẬP — VỤ MÙA ${getSeasonDisplay()}\nChọn mục muốn xem:`,
    { reply_markup: { inline_keyboard } }
  );
}

async function showEarlyAndOtherMenu(chatId) {
  const inline_keyboard = [
    [
      { text: "🧵 Tình hình tách Kabeki", callback_data: "STATS:OVERVIEW" },
      { text: "➕ Ghi nhận tách lưới", callback_data: "SHOW:TACH_MENU" },
    ],
    [
      { text: "⛵ Hạ thủy / Thả lưới", callback_data: "STATS:HATHUY" },
      { text: "📜 Dữ liệu Vụ cũ", callback_data: "SHOW:LEGACY_SEASON" },
    ],
    [
      { text: "📍 Thêm/Sửa Đám & Dây", callback_data: "STATS:ADDDAM" },
      { text: "📖 Hướng dẫn cú pháp", callback_data: "STATS:HELP" },
    ],
  ];
  await send(
    chatId,
    `📂 ĐẦU VỤ, LƯU TRỮ & CÀI ĐẶT (${getSeasonDisplay()}):`,
    { reply_markup: { inline_keyboard } }
  );
}

async function showStatsHubMenu(chatId) {
  return showIncomeHubMenu(chatId);
}

/* ================== PARSE NGÀY LINH HOẠT ================== */
function parseCustomDate(token, defaultToYesterday = true) {
  const now = kst();
  if (!token) {
    if (defaultToYesterday) {
      return new Date(now.getTime() - 86400000);
    }
    return now;
  }

  const str = String(token).trim();
  if (/^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(str)) {
    const parts = str.split("/");
    const d = Number(parts[0]);
    const m = Number(parts[1]) - 1;
    let y = parts[2] ? Number(parts[2]) : now.getFullYear();
    return new Date(y, m, d);
  }

  let dayNum = null;
  if (/^\d+d$/i.test(str)) {
    dayNum = Number(str.slice(0, -1));
  } else if (/^\d+$/.test(str)) {
    const n = Number(str);
    if (n >= 1 && n <= 31) dayNum = n;
  }

  if (dayNum != null) {
    return new Date(now.getFullYear(), now.getMonth(), dayNum);
  }

  return defaultToYesterday ? new Date(now.getTime() - 86400000) : now;
}

/* ================== TIẾN ĐỘ & TRẠNG THÁI CÁC ĐÁM ================== */
function resolveSegmentStep(o, prevProgress, curMax, isThuoc) {
  let max = curMax;
  const t = String(o.tinhHinh || "");
  const tLow = t.toLowerCase();
  const mRatio = String(t || o.note || "").match(/(\d+)\s*\/\s*(\d+)/);
  const mPlus = t.match(/\+\s*(\d+)\s*đ/i);
  const rowMax = Math.max(max, Number(o.maxG || 0), mRatio ? Number(mRatio[2]) : 0);
  if (rowMax > max && (tLow.includes("dỡ") || tLow.includes("dở") || mPlus)) {
    max = rowMax;
  }

  const isRoundClose = !isThuoc && (tLow.includes("chốt xong vòng") || tLow.includes("chot xong vong"));
  if (isRoundClose) {
    return { delta: 0, nextProg: prevProgress, isClean: true, max, isRoundClose: true };
  }

  const isCleanExact = isThuoc
    ? (t === "Đi thuốc" || t === "Đi thuốc sạch")
    : t.includes("Cắt sạch");
  const isExplicitPartial = (tLow.includes("dỡ") || tLow.includes("dở")) && !tLow.includes("đủ");
  const isExplicitDone = tLow.includes("đủ") || isCleanExact;

  if (mPlus) {
    const delta = Math.max(1, Number(mPlus[1]));
    const nextProg = Math.min(max, prevProgress + delta);
    const isClean = isExplicitDone || (max > 0 && nextProg >= max);
    return { delta, nextProg: isClean ? max : nextProg, isClean, max };
  }

  const rawVal = Number(o.dayG || 0);
  const ratioFirst = mRatio ? Number(mRatio[1]) : 0;
  const p = (isExplicitPartial && ratioFirst > 0 && ratioFirst < rowMax) ? ratioFirst : (rawVal > 0 ? rawVal : ratioFirst);

  if (!isExplicitPartial && (isCleanExact || (p >= max && max > 0))) {
    const delta = prevProgress > 0 ? Math.max(1, max - prevProgress) : max;
    return { delta, nextProg: max, isClean: true, max };
  }

  if (prevProgress > 0 && p > 0) {
    if (p <= prevProgress) {
      const nextProg = prevProgress + p;
      const isClean = max > 0 && nextProg >= max;
      return { delta: p, nextProg: isClean ? max : nextProg, isClean, max };
    }
    if (mRatio && ratioFirst > prevProgress) {
      const nextProg = Math.min(max, ratioFirst);
      const delta = Math.max(1, nextProg - prevProgress);
      const isClean = max > 0 && nextProg >= max;
      return { delta, nextProg: isClean ? max : nextProg, isClean, max };
    }
    const nextProg = prevProgress + p;
    const isClean = max > 0 && nextProg >= max;
    return { delta: p, nextProg: isClean ? max : nextProg, isClean, max };
  }

  const safeP = Math.max(0, Math.min(max, p));
  const isClean = !isExplicitPartial && max > 0 && safeP >= max;
  return { delta: safeP, nextProg: isClean ? max : safeP, isClean, max };
}

function computeBaiState(allObjs, bai) {
  const damU = String(bai).toUpperCase();
  let max = MAX_DAY[damU] || DAMS_CONFIG[damU]?.soDay || DEFAULT_NHA_MAY_DAY;

  const sorted = sortByDateTs(allObjs).filter((o) => o.bai === damU);
  let cleanDone = 0;
  let progress = 0;
  let lastCleanDate = "";
  let lastWorkDate = "";

  for (const o of sorted) {
    if (!isWorkRow(o)) continue;
    const step = resolveSegmentStep(o, progress, max, false);
    max = step.max;
    if (!step.isRoundClose) {
      lastWorkDate = o.date || lastWorkDate;
    }
    if (step.isClean) {
      cleanDone += 1;
      progress = 0;
      lastCleanDate = step.isRoundClose ? (lastWorkDate || o.date || lastCleanDate) : (o.date || lastCleanDate);
    } else {
      progress = step.nextProg;
    }
  }

  const currentVong = Math.max(1, cleanDone + 1);
  return {
    bai: damU,
    max,
    cleanDone,
    currentVong,
    progress,
    lastCleanDate,
    lastWorkDate,
  };
}

function buildWorkProgress({ allObjs, bai, gDelta }) {
  const damU = String(bai).toUpperCase();
  const st = computeBaiState(allObjs, damU);
  const max = st.max || MAX_DAY[damU] || DAMS_CONFIG[damU]?.soDay || DEFAULT_NHA_MAY_DAY;

  let actualDelta;
  let newProgress;
  let tinhHinh;
  let isClean;

  if (!gDelta || Number(gDelta) <= 0) {
    actualDelta = st.progress > 0 ? Math.max(1, max - st.progress) : max;
    newProgress = max;
    isClean = true;
    tinhHinh = st.progress > 0 ? `Cắt (+${actualDelta}đ · đủ ${max}/${max})` : "Cắt sạch";
  } else {
    actualDelta = Math.max(1, Math.round(Number(gDelta)));
    const sum = Number(st.progress || 0) + actualDelta;
    if (sum >= max) {
      actualDelta = st.progress > 0 ? Math.max(1, max - st.progress) : max;
      newProgress = max;
      isClean = true;
      tinhHinh = st.progress > 0 ? `Cắt (+${actualDelta}đ · đủ ${max}/${max})` : "Cắt sạch";
    } else {
      newProgress = sum;
      isClean = false;
      tinhHinh = `Cắt dỡ (+${actualDelta}đ · ${newProgress}/${max})`;
    }
  }

  const vong = st.currentVong;
  return { max, actualDelta, newProgress, tinhHinh, vong, isClean };
}

function computeLastPartialDelta(allObjs, bai) {
  const damU = String(bai).toUpperCase();
  const max = MAX_DAY[damU] || DAMS_CONFIG[damU]?.soDay || DEFAULT_NHA_MAY_DAY;
  const rows = allObjs.filter(
    (o) => o.bai === damU && (o.tinhHinh === "Cắt sạch" || o.tinhHinh === "Cắt dỡ")
  );
  if (!rows.length) return null;

  const last = rows[rows.length - 1];
  const lastProgress = Number(last.progress || last.dayG || 0);
  if (lastProgress >= max) return null;

  const prev = rows.length >= 2 ? rows[rows.length - 2] : null;
  const prevProgress = prev ? Number(prev.progress || prev.dayG || 0) : 0;
  const delta = Math.max(0, lastProgress - prevProgress);
  return delta > 0 ? delta : lastProgress > 0 ? lastProgress : null;
}

function assignVongAll(objs) {
  const sorted = sortByDateTs(objs);
  const doneMap = new Map();
  const progMap = new Map();
  const maxMap = new Map();
  const out = [];

  for (const o of sorted) {
    if (!isWorkRow(o)) {
      out.push({ ...o, vong: 0 });
      continue;
    }
    const bai = o.bai;
    const curMax = maxMap.get(bai) || MAX_DAY[bai] || o.maxG || DEFAULT_NHA_MAY_DAY;
    const done = doneMap.get(bai) || 0;
    const prevP = progMap.get(bai) || 0;
    const vong = Math.max(1, done + 1);
    const step = resolveSegmentStep(o, prevP, curMax, false);
    maxMap.set(bai, step.max);

    out.push({ ...o, vong, isClean: step.isClean });
    if (step.isClean) {
      doneMap.set(bai, done + 1);
      progMap.set(bai, 0);
    } else {
      progMap.set(bai, step.nextProg);
    }
  }
  return out;
}

/* ================== PARSE LỆNH CẮT KIM ================== */
function parseWorkLine(text) {
  const raw = (text || "").trim();
  if (!raw) return null;
  const lower = raw.toLowerCase().trim();

  if (lower.startsWith("tranh bao") || lower.startsWith("nghi bao") || lower === "bao") {
    return { type: "TRANH_BAO" };
  }
  if (lower.includes("nghỉ gió") || lower.includes("nghi gio")) {
    return { type: "NO_WORK", tinhHinh: "Nghỉ gió" };
  }
  if (lower.includes("làm bờ") || lower.includes("lam bo")) {
    return { type: "NO_WORK", tinhHinh: "Làm bờ" };
  }

  const parts = raw.split(/\s+/);
  const bai = (parts[0] || "").toUpperCase();
  if (!bai || /^\d+(?:\.\d+)?[GBKD]$/i.test(bai)) return null;

  const hasB = parts.some((p) => /^\d+b$/i.test(p));
  const hasK = parts.some((p) => /^\d+k$/i.test(p));
  if (!hasB || !hasK) return null;

  let g = null;
  let b = null;
  let k = null;
  let dateToken = null;
  let note = "";

  const noteIdx = parts.findIndex((p) => p.toLowerCase().startsWith("note:"));
  if (noteIdx >= 0) {
    note = parts
      .slice(noteIdx)
      .join(" ")
      .replace(/^note:\s*/i, "")
      .trim();
  }

  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    if (i === noteIdx) break;
    if (/^\d+g$/i.test(p)) g = Number(p.slice(0, -1));
    else if (/^\d+b$/i.test(p)) b = Number(p.slice(0, -1));
    else if (/^\d+k$/i.test(p)) k = Number(p.slice(0, -1));
    else if (/^\d+d$/i.test(p) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(p)) {
      dateToken = p;
    }
  }

  if (!b || !k) return null;
  return { type: "WORK", bai, gDelta: g, b, k, dateToken, note };
}

function parseMultiWorkLine(text) {
  const raw = (text || "").trim();
  if (!raw) return null;

  const parts = raw.split(/\s+/);
  if (parts.length < 4) return null;

  const idxB = parts.findIndex((p) => /^\d+b$/i.test(p));
  const idxK = parts.findIndex((p) => /^\d+k$/i.test(p));
  if (idxB === -1 || idxK === -1) return null;

  const totalB = Number(parts[idxB].slice(0, -1));
  const k = Number(parts[idxK].slice(0, -1));
  if (!Number.isFinite(totalB) || totalB <= 0 || !Number.isFinite(k) || k <= 0)
    return null;

  let dateToken = null;
  let idxDate = -1;
  for (let i = 0; i < parts.length; i++) {
    if (/^\d+d$/i.test(parts[i]) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(parts[i])) {
      dateToken = parts[i];
      idxDate = i;
      break;
    }
  }

  const bais = [];
  const baiSet = new Set();
  for (const p of parts) {
    const u = String(p || "").toUpperCase();
    if ((MAX_DAY[u] || DAMS_CONFIG[u]) && !baiSet.has(u)) {
      bais.push(u);
      baiSet.add(u);
    }
  }
  if (bais.length < 2) return null;

  const gByBai = {};
  let lastBai = null;
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i];
    const u = String(t || "").toUpperCase();
    if (MAX_DAY[u] || DAMS_CONFIG[u]) {
      lastBai = u;
      continue;
    }
    if (/^\d+g$/i.test(t) && lastBai) {
      const g = Number(String(t).slice(0, -1));
      if (Number.isFinite(g) && g > 0) gByBai[lastBai] = g;
    }
  }

  const noteTokens = [];
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i];
    const u = String(t || "").toUpperCase();
    if (MAX_DAY[u] || DAMS_CONFIG[u]) continue;
    if (/^\d+g$/i.test(t)) continue;
    if (i === idxB || i === idxK || i === idxDate) continue;
    noteTokens.push(t);
  }
  const note = noteTokens.join(" ").trim();

  const n = bais.length;
  const base = Math.floor(totalB / n);
  let rem = totalB - base * n;

  return bais.map((bai) => {
    const bShare = base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem -= 1;
    return {
      type: "WORK",
      bai,
      gDelta: gByBai[bai] != null ? gByBai[bai] : null,
      b: bShare,
      k,
      dateToken,
      note,
      _metaTotalB: totalB,
    };
  });
}

function parseTiepMultiLine(text) {
  const raw = (text || "").trim();
  if (!raw || !raw.match(/^tiep\s+/i)) return null;

  const body = raw.replace(/^tiep\s+/i, "").trim();
  const parts = body.split(/\s+/);
  if (parts.length < 3) return null;

  const idxB = parts.findIndex((p) => /^\d+b$/i.test(p));
  const idxK = parts.findIndex((p) => /^\d+k$/i.test(p));
  if (idxB === -1 || idxK === -1) return null;

  const totalB = Number(parts[idxB].slice(0, -1));
  const k = Number(parts[idxK].slice(0, -1));
  if (!Number.isFinite(totalB) || totalB <= 0 || !Number.isFinite(k) || k <= 0)
    return null;

  let dateToken = null;
  let idxDate = -1;
  for (let i = 0; i < parts.length; i++) {
    if (/^\d+d$/i.test(parts[i]) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(parts[i])) {
      dateToken = parts[i];
      idxDate = i;
      break;
    }
  }

  const bais = [];
  const baiSet = new Set();
  for (const p of parts) {
    const u = String(p || "").toUpperCase();
    if ((MAX_DAY[u] || DAMS_CONFIG[u]) && !baiSet.has(u)) {
      bais.push(u);
      baiSet.add(u);
    }
  }
  if (bais.length < 1) return null;

  const noteTokens = [];
  for (let i = 0; i < parts.length; i++) {
    const t = parts[i];
    const u = String(t || "").toUpperCase();
    if (MAX_DAY[u] || DAMS_CONFIG[u]) continue;
    if (i === idxB || i === idxK || i === idxDate) continue;
    noteTokens.push(t);
  }
  const note = noteTokens.join(" ").trim();

  const n = bais.length;
  const base = Math.floor(totalB / n);
  let rem = totalB - base * n;

  return bais.map((bai) => {
    const bShare = base + (rem > 0 ? 1 : 0);
    if (rem > 0) rem -= 1;
    return {
      type: "TIEP",
      bai,
      b: bShare,
      k,
      dateToken,
      note,
      _metaTotalB: totalB,
    };
  });
}

/* ================== THỰC HIỆN LỆNH CẮT KIM ================== */
async function processWorkEntry(parsed, chatId, userName) {
  const damU = parsed.bai.toUpperCase();
  if (!MAX_DAY[damU]) {
    await upsertDamConfig(damU, {
      loaiLuoi: "Lưới Nhà Máy",
      soDay: DEFAULT_NHA_MAY_DAY,
    });
  }

  const workDate = parseCustomDate(parsed.dateToken, true);
  const dateYmd = ymd(workDate);

  const rows = await getSeasonDataRows(true);
  const objs = rows.map(rowToObj);
  const objsUpToDate = objs.filter((o) => !o.date || o.date <= dateYmd);

  const { max, actualDelta, newProgress, tinhHinh, vong, isClean } = buildWorkProgress({
    allObjs: objsUpToDate,
    bai: damU,
    gDelta: parsed.gDelta,
  });

  const bc = baoChuan(parsed.b);
  const won = bc * parsed.k * 1000;

  const totalBefore = objs.reduce((s, o) => s + (o.won || 0), 0);
  const totalToNow = totalBefore + won;

  const stBefore = computeBaiState(objsUpToDate, damU);
  const forecast = isClean
    ? addDaysYmd(dateYmd, CUT_INTERVAL_DAYS)
    : stBefore.lastCleanDate
    ? addDaysYmd(stBefore.lastCleanDate, CUT_INTERVAL_DAYS)
    : "";

  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    damU,
    actualDelta,
    max,
    tinhHinh,
    parsed.b,
    bc,
    parsed.k,
    won,
    parsed.note || "",
  ]);

  const cfg = DAMS_CONFIG[damU];
  let thuocNote = "";
  if (cfg?.ngayThuocCuoi) {
    const kc = diffDays(cfg.ngayThuocCuoi, dateYmd);
    thuocNote = `\n💊 Lần đi thuốc gần nhất: ${cfg.ngayThuocCuoi} (cách đây ${kc} ngày)`;
  }

  const text =
`--- 🌊 SỔ KIM (Vòng: ${vong}) ---
[Vụ mùa: ${getSeasonDisplay()}]
Chào ${userName}, đây là kết quả lệnh của bạn:

📅 Ngày: ${fmtDayVN(workDate)}
📍 Đám: ${damU} (${cfg?.loaiLuoi || "Lưới Nhà Máy"})
✂️ Tình hình: ${tinhHinh} (${newProgress}/${max} dây)
📦 Sản lượng: ${parsed.b} bao lớn (≈ ${bc} bao chuẩn)
💰 Giá: ${parsed.k}k

💵 THU HÔM NAY: ${Number(won).toLocaleString()} ₩
🏆 TỔNG THU VỤ NÀY: ${moneyToTrieu(totalToNow)} ₩
----------------------------------${thuocNote}
${forecast ? `\n(Dự kiến cắt lại: ${forecast})` : ""}`.trim();

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

/* ================== CÁC HÀM XỬ LÝ SỰ KIỆN KỸ THUẬT ================== */

async function recordHaThuy(dateObj, chatId, userName) {
  const dateYmd = ymd(dateObj);
  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    "TOÀN TÀU",
    0,
    0,
    "Hạ thủy",
    0,
    0,
    0,
    0,
    `Tàu hạ thủy xuất bến vụ mùa ${getSeasonDisplay()}`,
  ]);

  const text =
`🚢 [VỤ MÙA ${getSeasonDisplay()}] ĐÃ GHI NHẬN TÀU HẠ THỦY!
📅 Ngày: ${fmtDayVN(dateObj)}
Chúc đội tàu một vụ mùa bội thu, thuận buồm xuôi gió! 🌊⚓`;

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

async function recordThaLuoi(dam, loaiLuoi, soDay, dateObj, chatId, userName) {
  const damU = dam.toUpperCase();
  const dateYmd = ymd(dateObj);

  await upsertDamConfig(damU, {
    loaiLuoi,
    soDay,
    ngayTha: dateYmd,
  });

  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    damU,
    0,
    soDay,
    "Thả lưới",
    0,
    0,
    0,
    0,
    `Thả ${loaiLuoi} (${soDay} dây)`,
  ]);

  const text =
`⚓ ĐÃ GHI NHẬN THẢ LƯỚI
[Vụ mùa: ${getSeasonDisplay()}]
📍 Đám: ${damU}
🕸️ Loại lưới: ${loaiLuoi}
📏 Quy mô: ${soDay} dây
📅 Ngày thả: ${fmtDayVN(dateObj)}`;

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

async function recordTachLuoi(dam, dateObj, chatId, userName) {
  const damU = dam.toUpperCase();
  const dateYmd = ymd(dateObj);
  const cfg = DAMS_CONFIG[damU] || {};

  let kcNgay = "";
  if (cfg.ngayTha) {
    const kc = diffDays(cfg.ngayTha, dateYmd);
    kcNgay = `Sau ${kc} ngày kể từ khi thả lưới (${cfg.ngayTha})`;
  }

  await upsertDamConfig(damU, { ngayTach: dateYmd });

  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    damU,
    0,
    cfg.soDay || 0,
    "Tách lưới",
    0,
    0,
    0,
    0,
    kcNgay || "Tách lưới",
  ]);

  const text =
`🕸️ ĐÃ GHI NHẬN TÁCH LƯỚI
📍 Đám: ${damU} (${cfg.loaiLuoi || "Lưới Tự Nhiên"})
📅 Ngày tách: ${fmtDayVN(dateObj)}
${kcNgay ? `⏱️ Thời gian: ${kcNgay}` : ""}`.trim();

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

function isThuocRow(o) {
  return (
    o.tinhHinh === "Đi thuốc" ||
    o.tinhHinh === "Đi thuốc sạch" ||
    o.tinhHinh === "Đi thuốc dỡ"
  );
}

function computeThuocState(allObjs, dam) {
  const damU = String(dam || "").toUpperCase();
  const cfg = DAMS_CONFIG[damU] || {};
  let max = Number(cfg.soDay || MAX_DAY[damU] || 60);

  const sorted = sortByDateTs(allObjs).filter(
    (o) => o.bai === damU && isThuocRow(o)
  );

  let cleanCount = 0;
  let progress = 0;
  let lastCleanDate = "";
  let lastAnyDate = "";
  const rounds = []; // các lần đi thuốc đã hoàn thành: { lan, date, diffPrev }
  let partialRows = []; // các đợt đi dỡ trong lần hiện tại

  for (const o of sorted) {
    lastAnyDate = o.date || lastAnyDate;
    const step = resolveSegmentStep(o, progress, max, true);
    max = step.max;
    if (step.isClean) {
      cleanCount += 1;
      const diffPrev = lastCleanDate ? diffDays(lastCleanDate, o.date) : null;
      rounds.push({ lan: cleanCount, date: o.date, diffPrev });
      progress = 0;
      partialRows = [];
      lastCleanDate = o.date || lastCleanDate;
    } else {
      progress = step.nextProg;
      partialRows.push({ date: o.date, delta: step.delta, dayG: progress });
    }
  }

  return {
    dam: damU,
    max,
    cleanCount,
    currentLan: cleanCount + 1,
    progress,
    remain: Math.max(0, max - progress),
    lastCleanDate,
    lastAnyDate,
    rounds,
    partialRows,
  };
}

async function recordDiThuoc(damList, dateObj, chatId, userName, gDelta = null) {
  const dateYmd = ymd(dateObj);
  const rows = await getSeasonDataRows(true);
  const objs = rows.map(rowToObj);
  const objsUpToDate = objs.filter((o) => !o.date || o.date <= dateYmd);
  const reportItems = [];

  for (const dam of damList) {
    const damU = dam.toUpperCase();
    const cfg = DAMS_CONFIG[damU] || {};
    const st = computeThuocState(objsUpToDate, damU);
    const max = st.max;
    const lan = st.currentLan;

    let actualDelta;
    let newProgress;
    let tinhHinh;
    let isClean;

    if (!gDelta || Number(gDelta) <= 0) {
      actualDelta = st.progress > 0 ? Math.max(1, max - st.progress) : max;
      newProgress = max;
      isClean = true;
      tinhHinh = st.progress > 0 ? `Đi thuốc (+${actualDelta}đ · đủ ${max}/${max})` : "Đi thuốc sạch";
    } else {
      actualDelta = Math.max(1, Math.round(Number(gDelta)));
      const sum = st.progress + actualDelta;
      if (sum >= max) {
        actualDelta = st.progress > 0 ? Math.max(1, max - st.progress) : max;
        newProgress = max;
        isClean = true;
        tinhHinh = st.progress > 0 ? `Đi thuốc (+${actualDelta}đ · đủ ${max}/${max})` : "Đi thuốc sạch";
      } else {
        newProgress = sum;
        isClean = false;
        tinhHinh = `Đi thuốc dỡ (+${actualDelta}đ · ${newProgress}/${max})`;
      }
    }

    let kcMsg = "";
    if (isClean) {
      const stepDesc = st.progress > 0 ? `Đi tiếp ${actualDelta}đ → đủ ${max}/${max}đ` : `Đủ ${max}/${max}đ`;
      if (st.lastCleanDate) {
        const kc = diffDays(st.lastCleanDate, dateYmd);
        kcMsg = `Lần ${lan} (${stepDesc}) - Cách Lần ${lan - 1} (${st.lastCleanDate}): ${kc} ngày`;
      } else if (cfg.ngayTha) {
        const kc = diffDays(cfg.ngayTha, dateYmd);
        kcMsg = `Lần 1 (${stepDesc}) - Sau thả ${kc} ngày`;
      } else {
        kcMsg = `Lần ${lan} (${stepDesc})`;
      }
      await upsertDamConfig(damU, { ngayThuocCuoi: dateYmd });
    } else {
      const remain = Math.max(0, max - newProgress);
      kcMsg = `Lần ${lan} (Đi ${actualDelta}đ · lũy kế ${newProgress}/${max}đ - còn ${remain}đ)`;
    }

    await appendSeasonDataRow([
      new Date().toISOString(),
      dateYmd,
      userName,
      damU,
      actualDelta,
      max,
      tinhHinh,
      0,
      0,
      0,
      0,
      kcMsg,
    ]);

    reportItems.push(`• Bãi ${damU}: ${kcMsg}`);
  }

  const text =
`💊 ĐÃ GHI NHẬN ĐI THUỐC
📅 Ngày: ${fmtDayVN(dateObj)}
${reportItems.join("\n")}`;

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

async function recordNghiBien(type, days, dateObj, chatId, userName) {
  const dateYmd = ymd(dateObj);
  let title = "Tránh bão";
  let desc = `Nghỉ tránh bão biển (${days} ngày)`;

  if (type === "GIO") {
    title = "Nghỉ gió";
    desc = "Nghỉ gió to biển động";
  } else if (type === "BO") {
    title = "Làm bờ";
    desc = "Làm công việc bờ";
  }

  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    "TOÀN TÀU",
    0,
    0,
    title,
    0,
    0,
    0,
    0,
    desc,
  ]);

  let text = "";
  if (type === "BAO") {
    text =
`🌀 ĐÃ GHI NHẬN NGHỈ TRÁNH BÃO
📅 Ngày: ${fmtDayVN(dateObj)}
Thời gian: ${days} ngày nghỉ bão.
Đã tính vào ngày nghỉ của tháng (lịch cắt kim giữ nguyên theo quy tắc).`;
  } else if (type === "GIO") {
    text = `💨 ĐÃ GHI NHẬN: Nghỉ gió to biển động (${fmtDayVN(dateObj)})`;
  } else {
    text = `⚓ ĐÃ GHI NHẬN: Làm bờ (${fmtDayVN(dateObj)})`;
  }

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

/* ================== QUẢN LÝ KABEKI (LƯỚI 5) & THẢ THÊM ================== */
function getActiveDams() {
  return Object.keys(DAMS_CONFIG)
    .filter((d) => d !== "KABEKI")
    .sort();
}

function getKabekiStats(objs) {
  const kbkCfg = DAMS_CONFIG["KABEKI"];
  const totalLines = Number(kbkCfg?.soDay || 630);
  const totalKbk = Math.round((totalLines / KABEKI_MULTIPLIER) * 10) / 10;

  let splitKbk = 0;
  for (const o of objs) {
    if (o.tinhHinh === "Tách lưới Kabeki") {
      splitKbk += Number(o.dayG || 0);
    }
  }

  const remainKbk = Math.max(0, Math.round((totalKbk - splitKbk) * 10) / 10);
  const movedLines = splitKbk * 4;
  const stayLines = splitKbk * 1;

  return { totalKbk, totalLines, splitKbk, remainKbk, movedLines, stayLines };
}

async function recordTachKabeki(soKabeki, targetDam, dateObj, chatId, userName, sourceDam = null) {
  const kbk = Number(soKabeki);
  if (!Number.isFinite(kbk) || kbk <= 0) {
    await send(chatId, "❌ Số đường kabeki cần tách phải lớn hơn 0.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  const dateYmd = ymd(dateObj);
  const tongLuoi = kbk * KABEKI_MULTIPLIER; // 5 đường/kabeki
  const movedLines = kbk * 4; // 4 đường chuyển sang bãi mới
  const stayLines = kbk * 1; // 1 đường ở lại vị trí gốc Kabeki
  const srcLabel = sourceDam && sourceDam !== "KABEKI" ? sourceDam.toUpperCase() : "vị trí Kabeki gốc";

  const rows = await getSeasonDataRows();
  const objs = rows.map(rowToObj);
  const statsBefore = getKabekiStats(objs);

  // KHÔNG TRỪ soDay gốc của KABEKI (giữ nguyên tổng ban đầu 126 kabeki = 630 đường)
  await upsertDamConfig("KABEKI", {
    loaiLuoi: "Kabeki (Lưới 5)",
    soDay: statsBefore.totalLines,
    ngayTach: dateYmd,
    note: `Tổng gốc ${statsBefore.totalKbk} kabeki (${statsBefore.totalLines} lưới) | Đã tách: ${statsBefore.splitKbk + kbk} kabeki`,
  });

  let damInfo = "";
  if (targetDam) {
    const damU = targetDam.toUpperCase();
    const damCfg = DAMS_CONFIG[damU] || { loaiLuoi: "Lưới Tách (Kabeki)", soDay: 0 };
    const newDamDay = Number(damCfg.soDay || 0) + movedLines;
    await upsertDamConfig(damU, {
      soDay: newDamDay,
      ngayTach: dateYmd,
      note: `${damCfg.note ? damCfg.note + " | " : ""}+${movedLines}đ từ tách ${kbk} kabeki (${srcLabel})`,
    });
    damInfo = `\n📍 Bãi ${damU} nhận: +${movedLines} đường (Tổng bãi ${damU}: ${newDamDay} đường)`;
  } else {
    damInfo = `\n📍 Đưa đi tách: ${movedLines} đường (4 đường/kabeki)`;
  }

  if (sourceDam && sourceDam !== "KABEKI") {
    await upsertDamConfig(sourceDam.toUpperCase(), { ngayTach: dateYmd });
  }

  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    targetDam ? targetDam.toUpperCase() : "KABEKI",
    kbk,        // E: số kabeki đã tách
    movedLines, // F: số đường chuyển sang bãi mới (4x)
    "Tách lưới Kabeki",
    0,
    0,
    0,
    0,
    `Tách ${kbk} kabeki từ ${srcLabel}${targetDam ? ` -> ${targetDam.toUpperCase()} (+${movedLines}đ)` : ""} | Ở lại ${srcLabel}: ${stayLines}đ`,
  ]);

  const newSplit = statsBefore.splitKbk + kbk;
  const newRemain = Math.max(0, Math.round((statsBefore.totalKbk - newSplit) * 10) / 10);

  const text =
`🕸️ ĐÃ TÁCH LƯỚI KABEKI (QUY TẮC 4 + 1)
📅 Ngày: ${fmtDayVN(dateObj)}
✂️ Tách từ ${srcLabel}: ${kbk} kabeki (= ${tongLuoi} đường lưới)${damInfo}
⚓ Ở lại tại ${srcLabel}: ${stayLines} đường (1 đường/kabeki)
----------------------------------
📦 Tổng gốc thả biển (giữ nguyên): ${statsBefore.totalKbk} kabeki (${statsBefore.totalLines} đường)
✅ Đã tách: ${newSplit} kabeki | Lưới 5 chưa tách: ${newRemain} kabeki`;

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

async function recordThemKabeki(soKabeki, dateObj, chatId, userName) {
  const kbk = Number(soKabeki);
  if (!Number.isFinite(kbk) || kbk <= 0) {
    await send(chatId, "❌ Số kabeki phải lớn hơn 0.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  const dateYmd = ymd(dateObj);
  const addDuong = kbk * KABEKI_MULTIPLIER;
  const kbkCfg = DAMS_CONFIG["KABEKI"] || { soDay: 0 };
  const newDuong = Number(kbkCfg.soDay || 0) + addDuong;
  const newKbk = Math.round((newDuong / KABEKI_MULTIPLIER) * 10) / 10;

  await upsertDamConfig("KABEKI", {
    loaiLuoi: "Kabeki (Lưới 5)",
    soDay: newDuong,
    ngayTha: dateYmd,
    note: `${newKbk} kabeki x 5 = ${newDuong} đường lưới chờ tách`,
  });

  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    "KABEKI",
    0,
    addDuong,
    "Thả Kabeki",
    0,
    0,
    0,
    0,
    `Thả thêm ${kbk} kabeki = ${addDuong} đường lưới`,
  ]);

  const text =
`⚓ ĐÃ THẢ THÊM KABEKI (LƯỚI 5)
📅 Ngày: ${fmtDayVN(dateObj)}
➕ Thả thêm: ${kbk} kabeki (= ${addDuong} đường lưới)
📦 Tổng Kabeki hiện tại: ${newKbk} kabeki (= ${newDuong} đường lưới)`;

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

async function recordThaThem(dam, addDay, loaiStr, dateObj, chatId, userName) {
  const damU = dam.toUpperCase();
  const n = Number(addDay);
  if (!damU || !Number.isFinite(n) || n <= 0) {
    await send(chatId, "❌ Cú pháp: tha them <Đám> <SốĐường> [Loại: nm/tn/so]", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  const dateYmd = ymd(dateObj);
  const cfg = DAMS_CONFIG[damU] || { loaiLuoi: "Lưới Tự Nhiên", soDay: 0, note: "" };
  const loai = loaiStr ? normalizeLoaiLuoi(loaiStr) : cfg.loaiLuoi;
  const newTotal = Number(cfg.soDay || 0) + n;
  const loaiText =
    cfg.loaiLuoi && loaiStr && !cfg.loaiLuoi.includes(loai)
      ? `${cfg.loaiLuoi} + ${n} ${loai}`
      : cfg.loaiLuoi || loai;

  await upsertDamConfig(damU, {
    loaiLuoi: loaiText,
    soDay: newTotal,
    ngayTha: cfg.ngayTha || dateYmd,
    note: `Đã thả ${newTotal} đường (vừa thả thêm ${n} đường ngày ${dateYmd})`,
  });

  await appendSeasonDataRow([
    new Date().toISOString(),
    dateYmd,
    userName,
    damU,
    0,
    newTotal,
    "Thả thêm lưới",
    0,
    0,
    0,
    0,
    `Thả thêm ${n} đường (${loai}) -> Tổng ${newTotal} đường`,
  ]);

  await send(
    chatId,
    `⚓ ĐÃ THẢ THÊM VÀO ĐÁM ${damU}\n➕ Thêm: ${n} đường (${loai})\n📏 Tổng đã thả hiện tại: ${newTotal} đường`,
    { reply_markup: buildMainKeyboard() }
  );
}

/* ================== MENU INLINE BUTTONS (1 CHẠM - KHÔNG CẦN GÕ) ================== */

async function showThuocMenu(chatId) {
  const dams = getActiveDams();
  const rows = await getSeasonDataRows();
  const objs = rows.map(rowToObj);
  const inline_keyboard = [];

  for (let i = 0; i < dams.length; i += 2) {
    const d1 = dams[i];
    const st1 = computeThuocState(objs, d1);
    const label1 =
      st1.progress > 0 ? `💊 ${d1} (dỡ ${st1.progress}/${st1.max})` : `💊 Bãi ${d1} (${st1.max}đ)`;
    const row = [{ text: label1, callback_data: `THUOC_PICK:${d1}` }];

    if (dams[i + 1]) {
      const d2 = dams[i + 1];
      const st2 = computeThuocState(objs, d2);
      const label2 =
        st2.progress > 0 ? `💊 ${d2} (dỡ ${st2.progress}/${st2.max})` : `💊 Bãi ${d2} (${st2.max}đ)`;
      row.push({ text: label2, callback_data: `THUOC_PICK:${d2}` });
    }
    inline_keyboard.push(row);
  }

  const text =
`💊 GHI NHẬN ĐI THUỐC (GIỐNG CẮT KIM)
• Bấm chọn bãi bên dưới để chọn **Đi sạch** hoặc **Đi dỡ số đường**.
• Hoặc gõ nhanh:
  - thuoc A27 (đi sạch A27 hôm nay)
  - thuoc A27 30 (đi dỡ 30 đường hôm nay)
  - thuoc A27 30g 15/11 (đi dỡ 30 đường ngày 15/11)`;

  await send(chatId, text, {
    reply_markup: inline_keyboard.length ? { inline_keyboard } : undefined,
  });
}

async function showTachLuoiMenu(chatId) {
  const dams = getActiveDams();
  const rows = await getSeasonDataRows();
  const objs = rows.map(rowToObj);
  const kbkStats = getKabekiStats(objs);

  const inline_keyboard = [];
  for (let i = 0; i < dams.length; i += 2) {
    const d1 = dams[i];
    const row = [{ text: `🕸️ Tách từ Đám ${d1}`, callback_data: `TACH_FROM:${d1}` }];
    if (dams[i + 1]) {
      const d2 = dams[i + 1];
      row.push({ text: `🕸️ Tách từ Đám ${d2}`, callback_data: `TACH_FROM:${d2}` });
    }
    inline_keyboard.push(row);
  }
  inline_keyboard.push([
    { text: "🕸️ Tách từ Kho Kabeki chung", callback_data: "TACH_FROM:KABEKI" },
  ]);

  const text =
`🕸️ TÁCH LƯỚI KABEKI (3 BƯỚC)
📦 Tổng gốc: ${kbkStats.totalKbk} dây Kabeki (= ${kbkStats.totalLines} lưới)
✅ Đã tách: ${kbkStats.splitKbk} dây | Chưa tách: ${kbkStats.remainKbk} dây

👉 Bước 1: Chọn ĐÁM NGUỒN cần tách lưới bên dưới:`;

  await send(chatId, text, {
    reply_markup: { inline_keyboard },
  });
}

async function showNghiBienMenu(chatId) {
  const inline_keyboard = [
    [
      { text: "🌀 Tránh bão 1 ngày", callback_data: "NGHI:BAO:1" },
      { text: "🌀 Tránh bão 2 ngày", callback_data: "NGHI:BAO:2" },
      { text: "🌀 Tránh bão 3 ngày", callback_data: "NGHI:BAO:3" },
    ],
    [
      { text: "💨 Nghỉ gió to", callback_data: "NGHI:GIO:1" },
      { text: "⚓ Làm việc bờ", callback_data: "NGHI:BO:1" },
    ],
  ];

  const text =
`🌊 GHI NHẬN NGHỈ BIỂN (1 CHẠM)
Chọn tình hình hôm nay:
(Tránh bão được tính vào ngày nghỉ của tháng, không làm lệch lịch cắt kim)`;

  await send(chatId, text, { reply_markup: { inline_keyboard } });
}

async function showHaThuyMenu(chatId) {
  const rows = await getSeasonDataRows();
  const objs = sortByDateTs(rows.map(rowToObj));

  const haThuy = objs.find((o) => o.tinhHinh === "Hạ thủy");
  const cotHau = objs.filter((o) => o.tinhHinh === "Cột hàu");
  const thaRows = objs.filter(
    (o) => o.tinhHinh === "Thả lưới" || o.tinhHinh === "Thả thêm lưới"
  );

  let info = `🚢 MỐC HẠ THỦY & THẢ LƯỚI (VỤ ${getSeasonDisplay()})\n\n`;
  info += `• Tàu hạ thủy: ${haThuy ? haThuy.date : "Chưa ghi nhận"}\n`;
  info += `• Cột hàu: ${cotHau.length ? cotHau.map((r) => r.date).join(", ") : "Chưa ghi nhận"}\n\n`;

  info += `⚓ LỊCH SỬ THẢ LƯỚI ĐÃ GHI:\n`;
  if (thaRows.length) {
    thaRows.forEach((r) => {
      info += `  • ${r.date}: ${r.bai} (${r.dayG}đ) — ${r.note || ""}\n`;
    });
  } else {
    info += `  (Chưa có lịch sử thả lưới)\n`;
  }

  info += `\n💡 Để ghi thêm đợt thả mới:\n  Gõ: tha luoi <Đám> <Loại: nm/tn/so> <SốĐường> [Ngày]\n  Hoặc: tha them <Đám> <SốĐường> [Loại]`;

  const inline_keyboard = [
    [{ text: "🚢 Ghi nhận Tàu Hạ Thủy Hôm Nay", callback_data: "HATHUY:TODAY" }],
    [{ text: "📖 Xem Tổng quan & Kabeki", callback_data: "STATS:OVERVIEW" }],
  ];

  await send(chatId, info.trim(), { reply_markup: { inline_keyboard } });
}

async function showAddDamMenu(chatId) {
  const dams = getActiveDams();
  let listText = "";
  for (const d of dams) {
    const cfg = DAMS_CONFIG[d];
    listText += `• ${d}: ${cfg.soDay} đường (${cfg.loaiLuoi})\n`;
  }

  const text =
`⚙️ QUẢN LÝ ĐÁM & SỐ ĐƯỜNG (VỤ ${getSeasonDisplay()})

📋 Các bãi đang có:
${listText || "(Chưa có bãi nào)"}
👉 Cú pháp thêm bãi mới:
  them dam <TênBãi> <Loại: nm/tn/so> <SốĐường>
  (VD: them dam B24 tn 40)

👉 Cú pháp sửa số đường:
  sua day <TênBãi> <SốĐườngMới>
  (VD: sua day A22 57)`;

  await send(chatId, text.trim(), { reply_markup: buildMainKeyboard() });
}

/* ================== THỐNG KÊ & BÁO CÁO ================== */
async function reportAllDamsStatus(chatId) {
  const rows = await getSeasonDataRows();
  const objs = rows.map(rowToObj);
  const dams = getActiveDams();

  if (!dams.length) {
    await send(
      chatId,
      `📋 Chưa có đám nào được thiết lập trong Vụ mùa ${getSeasonDisplay()}.\nBấm "📊 THỐNG KÊ MÙA VỤ" -> "➕ Thêm/Sửa Đám" để tạo đám nhanh nhé!`,
      { reply_markup: buildMainKeyboard() }
    );
    return;
  }

  const todayYmd = ymd(kst());
  let text = `🌊 TÌNH HÌNH CÁC ĐÁM - VỤ ${getSeasonDisplay()}\n\n`;

  for (const dam of dams) {
    const cfg = DAMS_CONFIG[dam];
    const st = computeBaiState(objs, dam);
    const thuocSt = computeThuocState(objs, dam);

    text += `📍 ${dam} (${cfg.soDay} đường):\n`;

    // Cắt kim
    if (st.cleanDone > 0 || st.progress > 0) {
      let cutInfo = `Vòng ${st.currentVong} (${st.progress}/${st.max}đ)`;
      if (st.lastCleanDate) {
        const kcCut = diffDays(st.lastCleanDate, todayYmd);
        const fc = addDaysYmd(st.lastCleanDate, CUT_INTERVAL_DAYS);
        cutInfo += ` | Sạch gần nhất: ${st.lastCleanDate} (${kcCut} ngày) → Cắt lại: ${fc}`;
      }
      text += `  • ✂️ Cắt kim: ${cutInfo}\n`;
    } else {
      text += `  • ✂️ Cắt kim: Chưa cắt\n`;
    }

    // Đi thuốc
    if (thuocSt.progress > 0) {
      text += `  • 💊 Đi thuốc: Lần ${thuocSt.currentLan} (đang dỡ ${thuocSt.progress}/${thuocSt.max}đ)\n`;
    } else if (thuocSt.lastCleanDate || cfg.ngayThuocCuoi) {
      const dThuoc = thuocSt.lastCleanDate || cfg.ngayThuocCuoi;
      const kcThuoc = diffDays(dThuoc, todayYmd);
      const ddmm = `${dThuoc.slice(8, 10)}/${dThuoc.slice(5, 7)}`;
      text += `  • 💊 Đi thuốc: Lần ${thuocSt.cleanCount} (${ddmm} - ${kcThuoc === 0 ? "Hôm nay" : `${kcThuoc} ngày trước`})\n`;
    } else {
      text += `  • 💊 Đi thuốc: Chưa đi\n`;
    }
    text += "\n";
  }

  const inline_keyboard = [
    [
      { text: "💊 Đi thuốc nhanh", callback_data: "SHOW:THUOC_MENU" },
      { text: "📆 Xem lịch cắt", callback_data: "SHOW:CUT_SCHEDULE" },
    ],
    [
      { text: "📖 Tổng quan đầu vụ & Kabeki", callback_data: "STATS:OVERVIEW" },
      { text: "🔄 Làm mới", callback_data: "SHOW:STATUS_MENU" },
    ],
  ];

  await send(chatId, text.trim(), {
    reply_markup: { inline_keyboard },
  });
}

async function reportOverviewAndKabeki(chatId) {
  const rows = await getSeasonDataRows();
  const objs = rows.map(rowToObj);
  const dams = getActiveDams();
  const kbkCfg = DAMS_CONFIG["KABEKI"];
  const kbkStats = getKabekiStats(objs);

  const haThuyRow = objs.find((o) => o.tinhHinh === "Hạ thủy");
  const cotHauRows = objs.filter((o) => o.tinhHinh === "Cột hàu");
  let mocText = "";
  if (haThuyRow) {
    const kc = diffDays(haThuyRow.date, ymd(kst()));
    mocText += `🚢 Tàu hạ thủy: ${haThuyRow.date} (được ${kc} ngày)\n`;
  }
  if (cotHauRows.length) {
    const dates = cotHauRows.map((r) => r.date).join(", ");
    mocText += `🦪 Cột hàu: ${dates}\n`;
  }

  let text = `📖 TỔNG QUAN ĐẦU VỤ & KABEKI (${getSeasonDisplay()})\n${mocText}\n`;

  for (const dam of dams) {
    const cfg = DAMS_CONFIG[dam];
    text += `📍 ${dam} [${cfg.loaiLuoi} - ${cfg.soDay} đường]:\n`;
    if (cfg.note) text += `  • Chi tiết: ${cfg.note}\n`;
    if (cfg.ngayTha) {
      const kcTha = diffDays(cfg.ngayTha, ymd(kst()));
      text += `  • Ngày thả: ${cfg.ngayTha} (${kcTha} ngày trước)\n`;
    }
    if (cfg.ngayTach) {
      text += `  • Tách lưới gần nhất: ${cfg.ngayTach}\n`;
    }
    text += "\n";
  }

  if (kbkCfg) {
    text += `----------------------------------\n`;
    text += `🕸️ KABEKI (Lưới 5):\n`;
    text += `  • Tổng gốc thả biển (giữ nguyên): ${kbkStats.totalKbk} dây Kabeki (= ${kbkStats.totalLines} đường lưới)\n`;
    text += `  • Đã tách: ${kbkStats.splitKbk} dây Kabeki (chuyển đi ${kbkStats.movedLines} đường | ở lại gốc ${kbkStats.stayLines} đường)\n`;
    text += `  • Chưa tách còn lại: ${kbkStats.remainKbk} dây Kabeki\n`;
  }

  const inline_keyboard = [
    [
      { text: "🕸️ Tách lưới Kabeki", callback_data: "SHOW:TACH_MENU" },
      { text: "📋 Tình hình cắt/thuốc", callback_data: "SHOW:STATUS_MENU" },
    ],
  ];

  await send(chatId, text.trim(), { reply_markup: { inline_keyboard } });
}

async function reportThuocStatus(chatId) {
  const rows = await getSeasonDataRows();
  const objs = sortByDateTs(rows.map(rowToObj));
  const dams = getActiveDams();

  if (!dams.length) {
    await send(chatId, "💊 Chưa có bãi/đám nào để theo dõi đi thuốc.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  let text = `💊 TÌNH HÌNH ĐI THUỐC CÁC ĐÁM - VỤ ${getSeasonDisplay()}\n\n`;
  const todayYmd = ymd(kst());

  for (const dam of dams) {
    const cfg = DAMS_CONFIG[dam];
    const st = computeThuocState(objs, dam);

    text += `📍 Bãi ${dam} (${cfg?.soDay || st.max} đường)`;
    if (st.cleanCount > 0) {
      text += ` — Đã xong ${st.cleanCount} lần:\n`;
    } else {
      text += `:\n`;
    }

    if (st.rounds.length > 0) {
      st.rounds.forEach((r) => {
        const ddmm = r.date ? `${r.date.slice(8, 10)}/${r.date.slice(5, 7)}/${r.date.slice(0, 4)}` : "";
        const diffStr = r.diffPrev != null ? ` (cách Lần ${r.lan - 1}: ${r.diffPrev} ngày)` : "";
        text += `  • Lần ${r.lan}: ${ddmm}${diffStr}\n`;
      });
    }

    if (st.progress > 0) {
      text += `  • Lần ${st.currentLan} (đang dỡ): ${st.progress}/${st.max} đường — còn ${st.remain}đ\n`;
    } else if (st.lastCleanDate) {
      const kc = diffDays(st.lastCleanDate, todayYmd);
      text += `  ⤷ Lần gần nhất cách đây ${kc === 0 ? "0 ngày (Hôm nay)" : `${kc} ngày`} | Tiếp theo: Lần ${st.currentLan}\n`;
    } else {
      text += `  • Chưa đi thuốc lần nào (Sắp tới: Lần 1)\n`;
    }
    text += "\n";
  }

  const inline_keyboard = [
    [
      { text: "💊 Ghi nhận ĐI THUỐC ngay", callback_data: "SHOW:THUOC_MENU" },
      { text: "✏️ Sửa ngày đi thuốc", callback_data: "SHOW:EDIT_LIST" },
    ],
  ];

  await send(chatId, text.trim(), { reply_markup: { inline_keyboard } });
}

function buildCalendarKeyboard(rowNum, year, month) {
  // month: 1..12
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevM = month === 1 ? 12 : month - 1;
  const prevY = month === 1 ? year - 1 : year;
  const nextM = month === 12 ? 1 : month + 1;
  const nextY = month === 12 ? year + 1 : year;

  const today = kst();
  const todayY = today.getUTCFullYear();
  const todayM = today.getUTCMonth() + 1;
  const todayD = today.getUTCDate();

  const inline_keyboard = [
    [
      { text: "⬅️ Tháng trước", callback_data: `CAL_VIEW:${rowNum}:${prevY}:${prevM}` },
      { text: `📅 Tháng ${String(month).padStart(2, "0")}/${year}`, callback_data: "NOOP" },
      { text: "Tháng sau ➡️", callback_data: `CAL_VIEW:${rowNum}:${nextY}:${nextM}` },
    ],
  ];

  let row = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const isToday = year === todayY && month === todayM && d === todayD;
    const label = isToday ? `[${d}]` : String(d).padStart(2, "0");
    const ymdVal = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    row.push({ text: label, callback_data: `CAL_PICK:${rowNum}:${ymdVal}` });
    if (row.length === 7) {
      inline_keyboard.push(row);
      row = [];
    }
  }
  if (row.length > 0) inline_keyboard.push(row);

  inline_keyboard.push([
    { text: "❌ Hủy", callback_data: "CANCEL_ACTION" },
  ]);

  return { inline_keyboard };
}

async function reportCutSchedule(chatId) {
  const rows = await getSeasonDataRows();
  const objs = rows.map(rowToObj);
  const dams = getActiveDams();

  if (!dams.length) {
    await send(chatId, "📆 Chưa có dữ liệu đám/bãi nào.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  const items = [];
  for (const dam of dams) {
    const st = computeBaiState(objs, dam);
    const forecast = st.lastCleanDate
      ? addDaysYmd(st.lastCleanDate, CUT_INTERVAL_DAYS)
      : "";

    if (!forecast) {
      items.push({ dam, forecast: "", sortKey: Infinity });
    } else {
      const [dd, mm, yyyy] = forecast.split("/");
      const t = new Date(`${yyyy}-${mm}-${dd}T00:00:00Z`).getTime();
      items.push({ dam, forecast, sortKey: t });
    }
  }

  items.sort((a, b) => a.sortKey - b.sortKey);

  let out = `📆 LỊCH CẮT DỰ KIẾN CÁC ĐÁM\n(Theo lần CẮT SẠCH gần nhất + ${CUT_INTERVAL_DAYS} ngày)\n`;
  for (const it of items) {
    const cfg = DAMS_CONFIG[it.dam];
    const loai = cfg?.loaiLuoi ? ` (${cfg.loaiLuoi})` : "";
    if (!it.forecast) {
      out += `\n• Đám ${it.dam}${loai}: (Chưa có dữ liệu cắt sạch)`;
    } else {
      out += `\n• Đám ${it.dam}${loai}: ➡️ ${it.forecast}`;
    }
  }

  await send(chatId, out.trim(), { reply_markup: buildMainKeyboard() });
}

async function reportMonth(chatId) {
  const rows = await getSeasonDataRows(true);
  const objs = rows.map(rowToObj);

  const now = kst();
  const monthKey = `${now.getUTCFullYear()}-${String(
    now.getUTCMonth() + 1
  ).padStart(2, "0")}`;

  const workDays = new Set();
  const stormDays = new Set();
  const windDays = new Set();
  const shoreDays = new Set();
  let totalWon = 0;
  let totalBao = 0;

  for (const o of objs) {
    if (!o.date || o.date.slice(0, 7) !== monthKey) continue;

    if (o.won > 0) {
      workDays.add(o.date);
      totalWon += o.won;
      totalBao += o.baoTau;
    } else {
      const t = (o.tinhHinh || "").toLowerCase();
      if (t.includes("bão") || t.includes("bao")) stormDays.add(o.date);
      else if (t.includes("nghỉ gió") || t.includes("gio")) windDays.add(o.date);
      else if (t.includes("làm bờ") || t.includes("bo")) shoreDays.add(o.date);
    }
  }

  const text =
`📅 THỐNG KÊ THÁNG ${monthKey}
[Vụ mùa: ${getSeasonDisplay()}]

• Số ngày đi làm: ${workDays.size} ngày
• Tránh bão: ${stormDays.size} ngày
• Nghỉ gió: ${windDays.size} ngày
• Làm bờ: ${shoreDays.size} ngày
----------------------------------
📦 Tổng sản lượng: ${totalBao} bao lớn (≈ ${baoChuan(totalBao)} bao chuẩn)
💵 Doanh thu tháng: ${Number(totalWon).toLocaleString()} ₩ (${moneyToTrieu(totalWon)})`.trim();

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

async function reportByVong(chatId) {
  const rows = await getSeasonDataRows(true);
  const objs = rows.map(rowToObj);
  const withV = assignVongAll(objs);

  const sumByV = new Map();
  const sumByBaiV = new Map();

  for (const o of withV) {
    if (!isWorkRow(o) || o.vong <= 0) continue;
    sumByV.set(o.vong, (sumByV.get(o.vong) || 0) + (o.won || 0));
    const key = `${o.bai}|${o.vong}`;
    sumByBaiV.set(key, (sumByBaiV.get(key) || 0) + (o.won || 0));
  }

  const vongs = [...sumByV.entries()].sort((a, b) => a[0] - b[0]);
  let out = `🔁 THỐNG KÊ THEO VÒNG [Vụ: ${getSeasonDisplay()}]\n`;
  if (!vongs.length) out += "\n(Chưa có dữ liệu thu hoạch)";
  for (const [v, won] of vongs) {
    out += `\n• Vòng ${v}: ${Number(won).toLocaleString()} ₩ (${moneyToTrieu(won)})`;
  }

  out += "\n\nChi tiết theo từng đám:";
  const list = [...sumByBaiV.entries()]
    .map(([k, won]) => {
      const [bai, v] = k.split("|");
      return { bai, vong: Number(v), won };
    })
    .sort((a, b) => (a.bai + a.vong).localeCompare(b.bai + b.vong));

  if (!list.length) out += "\n(Chưa có dữ liệu)";
  for (const it of list) {
    out += `\n- Đám ${it.bai}: V${it.vong}: ${Number(it.won).toLocaleString()} ₩`;
  }

  await send(chatId, out.trim(), { reply_markup: buildMainKeyboard() });
}

async function reportSeasonTotal(chatId) {
  const rows = await getSeasonDataRows(true);
  const objs = rows.map(rowToObj);

  let totalWon = 0;
  let totalBao = 0;

  for (const o of objs) {
    if (o.won > 0) {
      totalWon += o.won;
      totalBao += o.baoTau;
    }
  }

  const legacyRows = await getLegacyDataRows();
  const legacyWon = legacyRows.reduce((s, r) => s + (Number(r?.[10]) || 0), 0);

  const text =
`💰 TỔNG THU HOẠCH VỤ MÙA ${getSeasonDisplay()}
• Tổng số bao lớn: ${totalBao.toLocaleString()} bao
• Tổng số bao chuẩn: ${baoChuan(totalBao).toLocaleString()} bao
• TỔNG THU NHẬP: ${totalWon.toLocaleString()} ₩ (${moneyToTrieu(totalWon)})
----------------------------------
📂 Doanh thu Vụ cũ (năm ngoái): ${legacyWon.toLocaleString()} ₩ (${moneyToTrieu(legacyWon)})
(Bấm nút "📂 XEM DỮ LIỆU VỤ CŨ" để xem chi tiết lịch sử năm ngoái)`.trim();

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

async function reportCommandList(chatId) {
  const rows = await getSeasonDataRows(true);
  const objs = rows
    .map(rowToObj)
    .filter((o) => o.bai && o.baoTau > 0 && o.giaK > 0 && o.won > 0);

  if (!objs.length) {
    const legacyRows = await getLegacyDataRows();
    const legacyObjs = legacyRows
      .map(rowToObj)
      .filter((o) => o.bai && o.baoTau > 0 && o.giaK > 0 && o.won > 0);

    let out = `📋 Vụ mùa mới ${getSeasonDisplay()} chưa có lệnh cắt nào.\n\n📂 10 LỆNH GẦN NHẤT TỪ VỤ CŨ (TAB DATA):\n`;
    legacyObjs.slice(-10).forEach((o) => {
      out += `• ${o.date}: ${o.bai} ${o.baoTau}b ${o.giaK}k (${o.tinhHinh})\n`;
    });
    out += `\n(Bấm nút "📂 XEM DỮ LIỆU VỤ CŨ" để xem toàn bộ danh sách năm ngoái)`;

    await send(chatId, out.trim(), {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  let out = `📋 DANH SÁCH LỆNH CẮT ĐÃ GỬI [Vụ ${getSeasonDisplay()}]:\n\n`;
  objs.slice(-30).forEach((o) => {
    out += `• ${o.date}: ${o.bai} ${o.baoTau}b ${o.giaK}k (${o.tinhHinh})\n`;
  });

  await send(chatId, out.trim(), { reply_markup: buildMainKeyboard() });
}

async function sendHelp(chatId) {
  const text =
`ℹ️ HƯỚNG DẪN SỬ DỤNG SỔ KIM (VỤ MÙA ${getSeasonDisplay()})

💡 Mẹo: Hầu hết chức năng (Đi thuốc, Tách lưới, Tránh bão, Hạ thủy, Xóa) bạn chỉ cần BẤM NÚT TRÊN MÀN HÌNH là xong, không cần gõ lệnh!

1. KHI CẮT KIM (THU HOẠCH):
• Cắt sạch: A 60b 220k
• Cắt dỡ: A 30g 40b 220k
• Ghi bù ngày: A 60b 220k 15d
• Nhiều đám 1 lúc: A B 100b 250k
• Cắt tiếp đợt trước: Tiep A B 90b 320k

2. QUẢN LÝ ĐÁM:
• them dam <Tên> <Loại: nm/tn/so> [SốDây]
• sua day <Tên> <SốDâyMới>
• sua <cú pháp mới> (Sửa dòng cắt gần nhất)
• Xóa: Bấm nút "Xóa dòng gần nhất" và chọn nút Xác nhận.`.trim();

  await send(chatId, text, { reply_markup: buildMainKeyboard() });
}

/* ================== QUẢN LÝ SỬA / XÓA NÂNG CAO ================== */
const pendingEdit = new Map();
function setPendingEdit(chatId, payload) {
  pendingEdit.set(String(chatId), {
    ...payload,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
}
function getPendingEdit(chatId) {
  const p = pendingEdit.get(String(chatId));
  if (!p) return null;
  if (Date.now() > p.expiresAt) {
    pendingEdit.delete(String(chatId));
    return null;
  }
  return p;
}
function clearPendingEdit(chatId) {
  pendingEdit.delete(String(chatId));
}

async function syncDamLatestDatesFromData(dam) {
  const damU = String(dam || "").trim().toUpperCase();
  if (!damU || damU === "TOÀN TÀU") return;
  if (!DAMS_CONFIG[damU]) return;

  const rows = await getSeasonDataRows(true);
  const allObjs = sortByDateTs(rows.map(rowToObj));
  const latestThuoc = computeThuocState(allObjs, damU).lastCleanDate || "";
  let latestTach = "";
  for (const o of allObjs) {
    if (o.bai === damU && o.tinhHinh && o.tinhHinh.includes("Tách") && o.date) latestTach = o.date;
  }

  await upsertDamConfig(damU, {
    ngayThuocCuoi: latestThuoc,
    ngayTach: latestTach,
  });
}

function findRealRowNumOnSheet(rows, criteria) {
  const tsTarget = String(criteria?.ts || "").trim();
  const dateTarget = String(criteria?.date || "").trim();
  const baiTarget = String(criteria?.bai || "").trim().toUpperCase();
  const thTarget = String(criteria?.tinhHinh || "").trim();
  const dayGTarget = Number(criteria?.dayG || 0);
  const hintRowNum = Number(criteria?.rowNum || 0);

  // 1. Ưu tiên tuyệt đối: khớp chính xác ISO timestamp cột A (duy nhất 100%, không bao giờ lệch khi có dòng trống!)
  if (tsTarget) {
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (r && String(r[0] || "").trim() === tsTarget) {
        return i + 2;
      }
    }
  }
  // 2. Fallback khớp đồng thời ngày + tên đám + tình hình (+ số dây nếu có) từ mới nhất xuống
  if (dateTarget && baiTarget) {
    for (let i = rows.length - 1; i >= 0; i--) {
      const o = rowToObj(rows[i]);
      if (o.date === dateTarget && o.bai === baiTarget) {
        if (!thTarget || o.tinhHinh === thTarget) {
          if (!dayGTarget || o.dayG === dayGTarget) {
            return i + 2;
          }
        }
      }
    }
  }
  // 3. Fallback chỉ số dòng CHỈ khi dòng đó không trống và khớp tên đám (nếu có truyền bai)
  if (hintRowNum >= 2) {
    const idx = hintRowNum - 2;
    if (idx >= 0 && idx < rows.length && rows[idx] && rows[idx].length > 0) {
      const o = rowToObj(rows[idx]);
      if (!baiTarget || o.bai === baiTarget) {
        return hintRowNum;
      }
    }
  }
  return -1;
}

async function showEditDeleteListMenu(chatId) {
  const rows = await getSeasonDataRows();
  const recent = [];
  for (let i = rows.length - 1; i >= 0 && recent.length < 6; i--) {
    const o = rowToObj(rows[i]);
    if (o.ts || o.date || o.bai || o.tinhHinh) {
      recent.push({ rowNum: 2 + i, o });
    }
  }

  if (!recent.length) {
    await send(chatId, "📋 Chưa có dữ liệu nào để sửa hoặc xóa.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  const inline_keyboard = recent.map(({ rowNum, o }, idx) => {
    const extra = o.baoTau > 0 ? ` ${o.baoTau}b ${o.giaK}k` : "";
    const label = `${idx + 1}. [${o.date}] ${o.tinhHinh} ${o.bai}${extra}`.slice(0, 58);
    return [{ text: label, callback_data: `PICK_ROW:${rowNum}` }];
  });

  await send(
    chatId,
    "✏️ SỬA / 🗑️ XÓA DỮ LIỆU\nChọn 1 dòng bên dưới để sửa (ngày, bao, giá, dây) hoặc xóa:",
    { reply_markup: { inline_keyboard } }
  );
}

async function applyEditRowDate(rowNumber1Based, newDateYmd, chatId) {
  const rows = await getSeasonDataRows();
  const idx0 = rowNumber1Based - 2;
  if (idx0 < 0 || idx0 >= rows.length || !rows[idx0]) {
    await send(chatId, "⚠️ Không tìm thấy dòng cần sửa.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  const oldRow = [...rows[idx0]];
  while (oldRow.length < 12) oldRow.push("");
  oldRow[1] = newDateYmd; // Cột B: Date

  await updateSeasonDataRow(rowNumber1Based, oldRow);
  const o = rowToObj(oldRow);
  await syncDamLatestDatesFromData(o.bai);

  await send(
    chatId,
    `✅ ĐÃ CẬP NHẬT NGÀY THÀNH CÔNG!\n• Dòng: ${o.tinhHinh} ${o.bai}\n• Ngày mới: ${newDateYmd}`,
    { reply_markup: buildMainKeyboard() }
  );
}

async function applyEditRowWork(rowNumber1Based, parsed, chatId, userName) {
  const rows = await getSeasonDataRows();
  const idx0 = rowNumber1Based - 2;
  if (idx0 < 0 || idx0 >= rows.length || !rows[idx0]) {
    await send(chatId, "⚠️ Không tìm thấy dòng cần sửa.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  const oldObj = rowToObj(rows[idx0]);
  const objs = rows.map(rowToObj);
  const objsBefore = objs.filter((_, i) => i < idx0);

  const damU = (parsed.bai || oldObj.bai).toUpperCase();
  const dateYmd = parsed.dateToken
    ? ymd(parseCustomDate(parsed.dateToken, true))
    : oldObj.date;

  const { max, newProgress, tinhHinh, vong } = buildWorkProgress({
    allObjs: objsBefore,
    bai: damU,
    gDelta: parsed.gDelta,
  });

  const bc = baoChuan(parsed.b);
  const won = bc * parsed.k * 1000;

  const newRow = [
    oldObj.ts || new Date().toISOString(),
    dateYmd,
    userName || oldObj.thu,
    damU,
    newProgress,
    max,
    tinhHinh,
    parsed.b,
    bc,
    parsed.k,
    won,
    parsed.note || oldObj.note || "",
  ];

  await updateSeasonDataRow(rowNumber1Based, newRow);

  await send(
    chatId,
    `✏️ ĐÃ SỬA LỆNH CẮT THÀNH CÔNG (Vòng ${vong}):\n📅 Ngày: ${dateYmd}\n📍 Bãi: ${damU}\n✂️ Tình hình: ${tinhHinh} (${newProgress}/${max} dây)\n📦 Sản lượng: ${parsed.b} bao (≈ ${bc} bao chuẩn)\n💰 Giá: ${parsed.k}k\n💵 THU: ${won.toLocaleString()} ₩`,
    { reply_markup: buildMainKeyboard() }
  );
}

function findLastRowIndexAny(rows) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const o = rowToObj(rows[i]);
    if (o.ts || o.date || o.thu || o.bai || o.tinhHinh) return 2 + i;
  }
  return null;
}

function findLastWorkRowIndexForUserAndBai(rows, userName, bai) {
  for (let i = rows.length - 1; i >= 0; i--) {
    const o = rowToObj(rows[i]);
    if (o.thu === userName && o.bai === bai && isWorkRow(o)) return 2 + i;
  }
  return null;
}

/* ================== XỬ LÝ CALLBACK QUERY (KHI NGƯỜI DÙNG BẤM NÚT INLINE) ================== */
async function handleCallbackQuery(cb) {
  const chatId = cb.message?.chat?.id;
  const data = cb.data || "";
  const userName = cb.from?.first_name || "Bạn";

  await tg("answerCallbackQuery", {
    callback_query_id: cb.id,
    text: "⚡ Đang xử lý...",
  });

  if (!chatId) return;

  // Chọn bãi đi thuốc -> hiện Đi sạch hoặc Đi dỡ
  if (data.startsWith("THUOC_PICK:")) {
    const dam = data.split(":")[1];
    const rows = await getSeasonDataRows();
    const st = computeThuocState(rows.map(rowToObj), dam);
    const cleanBtnText =
      st.progress > 0
        ? `✅ Đi nốt phần còn lại (${st.remain}đ)`
        : `✅ Đi sạch hết (${st.max}đ)`;

    const inline_keyboard = [
      [{ text: cleanBtnText, callback_data: `THUOC_CLEAN:${dam}` }],
      [{ text: "✂️ Đi dỡ (nhập số đường)", callback_data: `THUOC_PARTIAL_ASK:${dam}` }],
      [{ text: "⬅️ Chọn bãi khác", callback_data: "SHOW:THUOC_MENU" }],
    ];

    const infoLine =
      st.progress > 0
        ? `\n⏳ Hiện đang đi dỡ: ${st.progress}/${st.max} đường (còn ${st.remain}đ)`
        : "";

    await send(
      chatId,
      `💊 ĐI THUỐC BÃI ${dam} — LẦN ${st.currentLan} (Tổng ${st.max} đường)${infoLine}\nChọn hình thức bên dưới:`,
      { reply_markup: { inline_keyboard } }
    );
    return;
  }

  if (data.startsWith("THUOC_CLEAN:")) {
    const dam = data.split(":")[1];
    clearPendingEdit(chatId);
    await recordDiThuoc([dam], kst(), chatId, userName, null);
    return;
  }

  if (data.startsWith("THUOC_PARTIAL_ASK:")) {
    const dam = data.split(":")[1];
    const rows = await getSeasonDataRows();
    const st = computeThuocState(rows.map(rowToObj), dam);
    setPendingEdit(chatId, { mode: "THUOC_PARTIAL", bai: dam });
    await send(
      chatId,
      `💊 ĐI THUỐC DỠ BÃI ${dam} (còn ${st.remain}/${st.max} đường)\nNhập số đường hôm nay đã đi thuốc (VD: 30 hoặc 30 15/11):`,
      {
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Hủy", callback_data: "CANCEL_ACTION" }]],
        },
      }
    );
    return;
  }

  // Đi thuốc trực tiếp (tương thích cũ)
  if (data.startsWith("THUOC:")) {
    const target = data.split(":")[1];
    await recordDiThuoc([target], kst(), chatId, userName, null);
    return;
  }

  // Bước 1 -> Bước 2 tách lưới: chọn Đám nguồn -> hỏi số dây Kabeki muốn tách
  if (data.startsWith("TACH_FROM:")) {
    const sourceDam = data.split(":")[1];
    setPendingEdit(chatId, { mode: "TACH_ASK_COUNT", sourceDam });
    await send(
      chatId,
      `🕸️ TÁCH LƯỚI TỪ ${sourceDam === "KABEKI" ? "KHO KABEKI" : `ĐÁM ${sourceDam}`}\n👉 Bước 2: Nhập **số dây Kabeki** bạn muốn tách (VD: 10):`,
      {
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Hủy", callback_data: "CANCEL_ACTION" }]],
        },
      }
    );
    return;
  }

  // Bước 3: Chọn Đám đích có sẵn
  if (data.startsWith("TACH_TO:")) {
    const parts = data.split(":");
    const sourceDam = parts[1];
    const count = Number(parts[2] || 0);
    const destDam = parts[3];
    clearPendingEdit(chatId);
    await recordTachKabeki(count, destDam, kst(), chatId, userName, sourceDam);
    return;
  }

  // Bước 3b: Tạo Đám đích MỚI
  if (data.startsWith("TACH_TO_NEW:")) {
    const parts = data.split(":");
    const sourceDam = parts[1];
    const count = Number(parts[2] || 0);
    setPendingEdit(chatId, { mode: "TACH_NEW_DEST_NAME", sourceDam, count });
    await send(
      chatId,
      `➕ TÁCH ${count} DÂY KABEKI SANG ĐÁM MỚI\nNhập tên Đám mới bạn muốn chuyển tới (VD: B24):`,
      {
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Hủy", callback_data: "CANCEL_ACTION" }]],
        },
      }
    );
    return;
  }

  // Tách Kabeki nhanh (tương thích cũ)
  if (data.startsWith("KABEKI_TACH:")) {
    const soKbk = Number(data.split(":")[1] || 0);
    await recordTachKabeki(soKbk, null, kst(), chatId, userName);
    return;
  }

  // Tách lưới
  if (data.startsWith("TACH:")) {
    const dam = data.split(":")[1];
    await recordTachLuoi(dam, kst(), chatId, userName);
    return;
  }

  // Nghỉ biển
  if (data.startsWith("NGHI:")) {
    const parts = data.split(":");
    const type = parts[1]; // BAO / GIO / BO
    const days = Number(parts[2] || 1);
    await recordNghiBien(type, days, kst(), chatId, userName);
    return;
  }

  // Hạ thủy
  if (data === "HATHUY:TODAY") {
    await recordHaThuy(kst(), chatId, userName);
    return;
  }

  // Thả lưới nhanh
  if (data.startsWith("THA:")) {
    const parts = data.split(":");
    const dam = parts[1];
    await recordThaLuoi(dam, "Lưới Nhà Máy", DEFAULT_NHA_MAY_DAY, kst(), chatId, userName);
    return;
  }

  // Thêm đám nhanh
  if (data.startsWith("ADD_DAM:")) {
    const parts = data.split(":");
    const dam = parts[1];
    const soDay = Number(parts[2] || 180);
    await upsertDamConfig(dam, { loaiLuoi: "Lưới Nhà Máy", soDay });
    await send(
      chatId,
      `✅ Đã tạo Đám ${dam} (Lưới Nhà Máy - ${soDay} dây).`,
      { reply_markup: buildMainKeyboard() }
    );
    return;
  }

  // Xóa dòng gần nhất
  if (data === "CONFIRM_DEL_LAST") {
    const rows = await getSeasonDataRows();
    const idx = findLastRowIndexAny(rows);
    if (!idx) {
      await send(chatId, "⚠️ Không có dữ liệu để xóa.", {
        reply_markup: buildMainKeyboard(),
      });
      return;
    }
    await clearSeasonDataRow(idx);
    await send(chatId, "✅ Đã xóa dòng gần nhất thành công.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  if (data === "CANCEL_ACTION") {
    clearPendingEdit(chatId);
    await send(chatId, "❌ Đã hủy thao tác.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  // Chọn đám cắt kim 1 chạm trên Telegram
  if (data.startsWith("CUT_PICK:")) {
    const dam = data.split(":")[1];
    const rows = await getSeasonDataRows();
    const st = computeBaiState(rows.map(rowToObj), dam);
    const cleanLbl = st.progress > 0 ? `✅ Cắt sạch nốt ${st.remain}đ` : `✅ Cắt sạch (${st.max}đ)`;
    const inline_keyboard = [
      [{ text: `${cleanLbl} + Đã đi thuốc`, callback_data: `CUT_ASK:${dam}:clean:1` }],
      [{ text: `${cleanLbl} (Chưa đi thuốc)`, callback_data: `CUT_ASK:${dam}:clean:0` }],
      [{ text: `✂️ Cắt dỡ + Đã đi thuốc`, callback_data: `CUT_ASK:${dam}:partial:1` }],
      [{ text: `✂️ Cắt dỡ (Chưa đi thuốc)`, callback_data: `CUT_ASK:${dam}:partial:0` }],
      [{ text: "⬅️ Chọn đám khác", callback_data: "SHOW:CUT_MENU" }],
    ];
    await send(
      chatId,
      `✂️ CẮT KIM ĐÁM ${dam} (${st.progress > 0 ? `đang dỡ ${st.progress}/${st.max}đ, còn ${st.remain}đ` : `tổng ${st.max}đ`})\nChọn tình trạng cắt & đi thuốc:`,
      { reply_markup: { inline_keyboard } }
    );
    return;
  }

  if (data.startsWith("CUT_ASK:")) {
    const [, dam, cutMode, autoTh] = data.split(":");
    setPendingEdit(chatId, {
      mode: "CUT_QUICK_ENTRY",
      bai: dam,
      cutMode,
      autoThuoc: autoTh === "1",
    });
    const ex = cutMode === "partial" ? "30g 45b 250k (hoặc thêm ngày: 30g 45b 250k 13/12)" : "70b 250k (hoặc thêm ngày: 70b 250k 13/12)";
    await send(
      chatId,
      `✂️ Nhập số liệu cho ${dam} (${cutMode === "partial" ? "Cắt dỡ" : "Cắt sạch"}${autoTh === "1" ? " + Đi thuốc luôn" : ""}):\n👉 Gõ: ${ex}`,
      { reply_markup: { inline_keyboard: [[{ text: "❌ Hủy", callback_data: "CANCEL_ACTION" }]] } }
    );
    return;
  }

  if (data === "CUT_MULTI_INFO") {
    await send(
      chatId,
      `✂️ CẮT GỘP NHIỀU ĐÁM — Gõ trực tiếp vào ô chat:\n• Gộp 2 đám: B17 + B24 75b 250k\n• Gộp kèm ngày: B17 + B24 75b 250k 10/12`,
      { reply_markup: buildMainKeyboard() }
    );
    return;
  }

  if (data === "SHOW:CUT_MENU") return showCutKimMenu(chatId);
  if (data === "SHOW:THUOC_MENU") return showThuocMenu(chatId);
  if (data === "SHOW:TACH_MENU") return showTachLuoiMenu(chatId);
  if (data === "SHOW:CUT_SCHEDULE") return reportCutSchedule(chatId);

  // Thống kê mùa vụ hub callbacks
  if (data === "STATS:OVERVIEW") return reportOverviewAndKabeki(chatId);
  if (data === "STATS:MONTH") return reportMonth(chatId);
  if (data === "STATS:VONG") return reportByVong(chatId);
  if (data === "STATS:SEASON") return reportSeasonTotal(chatId);
  if (data === "STATS:COMMANDS") return reportCommandList(chatId);
  if (data === "STATS:HELP") return sendHelp(chatId);
  if (data === "STATS:HATHUY") return showHaThuyMenu(chatId);
  if (data === "STATS:ADDDAM") return showAddDamMenu(chatId);

  // Sửa / Xóa nâng cao callbacks
  if (data === "SHOW:EDIT_LIST") return showEditDeleteListMenu(chatId);

  if (data.startsWith("PICK_ROW:")) {
    const rowNum = Number(data.split(":")[1]);
    const rows = await getSeasonDataRows();
    const idx0 = rowNum - 2;
    if (idx0 < 0 || idx0 >= rows.length || !rows[idx0]) {
      await send(chatId, "⚠️ Dòng này không còn tồn tại.", {
        reply_markup: buildMainKeyboard(),
      });
      return;
    }
    const o = rowToObj(rows[idx0]);
    const isCut = isWorkRow(o);
    const inline_keyboard = [
      [{ text: "📅 Sửa Ngày", callback_data: `EDIT_DATE_PICK:${rowNum}` }],
    ];
    if (isCut) {
      inline_keyboard[0].push({
        text: "📦 Sửa Bao / Giá / Dây",
        callback_data: `EDIT_WORK_ASK:${rowNum}`,
      });
    }
    inline_keyboard.push([
      { text: "🗑️ Xóa dòng này", callback_data: `DEL_ROW_ASK:${rowNum}` },
      { text: "⬅️ Quay lại", callback_data: "SHOW:EDIT_LIST" },
    ]);

    const detail = isCut
      ? `${o.tinhHinh} ${o.bai} (${o.dayG}/${o.maxG} dây) - ${o.baoTau}b ${o.giaK}k`
      : `${o.tinhHinh} ${o.bai} ${o.note ? `(${o.note})` : ""}`;

    await send(
      chatId,
      `📌 ĐANG CHỌN DÒNG:\n📅 Ngày: ${o.date}\n📝 Nội dung: ${detail}\n\nBạn muốn làm gì với dòng này?`,
      { reply_markup: { inline_keyboard } }
    );
    return;
  }

  if (data === "NOOP") return;

  if (data.startsWith("EDIT_DATE_PICK:")) {
    const rowNum = Number(data.split(":")[1]);
    setPendingEdit(chatId, { mode: "EDIT_DATE", rowNumber1Based: rowNum });
    const now = kst();
    const cal = buildCalendarKeyboard(rowNum, now.getUTCFullYear(), now.getUTCMonth() + 1);
    await send(
      chatId,
      "📅 CHỌN NGÀY MỚI TRÊN LỊCH:\nBấm thẳng vào ngày bạn muốn sửa (hoặc đổi tháng bằng nút ⬅️ / ➡️):",
      { reply_markup: cal }
    );
    return;
  }

  if (data.startsWith("CAL_VIEW:")) {
    const parts = data.split(":");
    const rowNum = Number(parts[1]);
    const y = Number(parts[2]);
    const m = Number(parts[3]);
    const cal = buildCalendarKeyboard(rowNum, y, m);
    await tg("editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: cb.message?.message_id,
      reply_markup: cal,
    });
    return;
  }

  if (data.startsWith("CAL_PICK:")) {
    const parts = data.split(":");
    const rowNum = Number(parts[1]);
    const pickedYmd = parts[2];
    clearPendingEdit(chatId);
    await applyEditRowDate(rowNum, pickedYmd, chatId);
    return;
  }

  if (data.startsWith("SET_DATE:")) {
    const parts = data.split(":");
    const rowNum = Number(parts[1]);
    const daysAgo = Number(parts[2] || 0);
    clearPendingEdit(chatId);
    const d = new Date(kst().getTime() - daysAgo * 86400000);
    await applyEditRowDate(rowNum, ymd(d), chatId);
    return;
  }

  if (data.startsWith("EDIT_WORK_ASK:")) {
    const rowNum = Number(data.split(":")[1]);
    const rows = await getSeasonDataRows();
    const o = rowToObj(rows[rowNum - 2]);
    setPendingEdit(chatId, {
      mode: "EDIT_WORK",
      rowNumber1Based: rowNum,
      bai: o.bai,
      dateYmd: o.date,
    });
    await send(
      chatId,
      `✏️ SỬA LỆNH CẮT (${o.bai} - ${o.date})\nNhập số liệu mới vào ô chat (không cần gõ lại tên bãi nếu không đổi):\n• VD cắt sạch: 50b 220k\n• VD cắt dỡ: 30g 40b 210k`,
      {
        reply_markup: {
          inline_keyboard: [[{ text: "❌ Hủy", callback_data: "CANCEL_ACTION" }]],
        },
      }
    );
    return;
  }

  if (data.startsWith("DEL_ROW_ASK:")) {
    const rowNum = Number(data.split(":")[1]);
    await send(chatId, "⚠️ Bạn chắc chắn muốn XÓA dòng này chứ?", {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "✅ XÁC NHẬN XÓA", callback_data: `DEL_ROW_DO:${rowNum}` },
            { text: "❌ Hủy", callback_data: "CANCEL_ACTION" },
          ],
        ],
      },
    });
    return;
  }

  if (data.startsWith("DEL_ROW_DO:")) {
    const rawParts = data.slice("DEL_ROW_DO:".length).split("|");
    const rowNum = Number(rawParts[0] || 0);
    const tsHint = rawParts[1] || "";
    const dateHint = rawParts[2] || "";
    const baiHint = rawParts[3] || "";
    const rows = await getSeasonDataRows(true);
    const realRowNum = findRealRowNumOnSheet(rows, {
      rowNum,
      ts: tsHint,
      date: dateHint,
      bai: baiHint,
    });
    if (realRowNum >= 2) {
      const idx0 = realRowNum - 2;
      const oldBai = idx0 >= 0 && rows[idx0] ? rowToObj(rows[idx0]).bai : baiHint;
      await clearSeasonDataRow(realRowNum);
      await getSeasonDataRows(true);
      if (oldBai) await syncDamLatestDatesFromData(oldBai);
    }
    await send(chatId, "✅ Đã xóa dòng vừa chọn thành công!", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  // Menu redirects
  if (data === "SHOW:THUOC_MENU") return showThuocMenu(chatId);
  if (data === "SHOW:TACH_MENU") return showTachLuoiMenu(chatId);
  if (data === "SHOW:CUT_SCHEDULE") return reportCutSchedule(chatId);
  if (data === "SHOW:STATUS_MENU") return reportAllDamsStatus(chatId);
  if (data === "SHOW:LEGACY_SEASON") return reportLegacySeason(chatId);
}

/* ================== XỬ LÝ TIN NHẮN TEXT ================== */
async function handleTextMessage(msg) {
  const chatId = msg.chat?.id;
  if (!chatId) return;

  const userName = msg.from?.first_name || "Bạn";
  const textRaw = (msg.text || "").trim();

  // Xác nhận xóa bằng mã 2525 (dự phòng)
  if (textRaw === CONFIRM_CODE) {
    const rows = await getSeasonDataRows();
    const idx = findLastRowIndexAny(rows);
    if (!idx) {
      await send(chatId, "Không có dữ liệu để xóa.", {
        reply_markup: buildMainKeyboard(),
      });
      return;
    }
    const oldBai = rowToObj(rows[idx - 2]).bai;
    await clearSeasonDataRow(idx);
    if (oldBai) await syncDamLatestDatesFromData(oldBai);
    await send(chatId, "✅ Đã xóa dòng gần nhất.", {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  // ====== NÚT BẤM MENU DƯỚI KHUNG CHAT ======
  const menuButtons = new Set([
    "/start",
    "✂️ Ghi nhận cắt kim",
    "📋 Tình hình các đám",
    "💊 Tình hình đi thuốc",
    "💰 Thu nhập",
    "📂 Đầu vụ & Khác",
    "📆 Lịch cắt các đám",
    "💊 Ghi nhận ĐI THUỐC",
    "🕸️ Ghi nhận TÁCH LƯỚI",
    "📊 THỐNG KÊ MÙA VỤ",
    "✏️ Sửa / 🗑️ Xóa dữ liệu",
    "📅 Thống kê tháng này",
    "🔁 Thống kê theo VÒNG",
    "💰 TỔNG THU VỤ MÙA",
    "📋 Lệnh cắt đã gửi",
    "📂 XEM DỮ LIỆU VỤ CŨ",
    "ℹ️ Hướng dẫn cú pháp",
    "🚢 Mốc Hạ thủy / Thả lưới",
    "🌀 Tránh bão / Nghỉ gió",
    "➕ Thêm/Sửa Đám & Lưới",
  ]);

  if (menuButtons.has(textRaw)) {
    clearPendingEdit(chatId);
  }

  if (textRaw === "/start") {
    await send(
      chatId,
      `🌊 SỔ KIM SẴN SÀNG - VỤ MÙA ${getSeasonDisplay()}!\nĐã tải ${
        getActiveDams().length
      } bãi cắt + kho Kabeki.\nChọn menu gọn bên dưới để thao tác ngay:`,
      { reply_markup: buildMainKeyboard() }
    );
    return showCutKimMenu(chatId);
  }

  if (textRaw === "✂️ Ghi nhận cắt kim") return showCutKimMenu(chatId);
  if (textRaw === "📋 Tình hình các đám") {
    await reportAllDamsStatus(chatId);
    await send(chatId, "📅 Xem nhanh lịch cắt sắp tới:", {
      reply_markup: { inline_keyboard: [[{ text: "📅 Mở Lịch cắt (+15 ngày)", callback_data: "SHOW:CUT_SCHEDULE" }]] },
    });
    return;
  }
  if (textRaw === "💊 Tình hình đi thuốc") {
    await reportThuocStatus(chatId);
    await send(chatId, "💊 Cần ghi nhận đi thuốc mới?", {
      reply_markup: { inline_keyboard: [[{ text: "➕ Ghi nhận ĐI THUỐC", callback_data: "SHOW:THUOC_MENU" }]] },
    });
    return;
  }
  if (textRaw === "💰 Thu nhập") return showIncomeHubMenu(chatId);
  if (textRaw === "📂 Đầu vụ & Khác") return showEarlyAndOtherMenu(chatId);
  if (textRaw === "📆 Lịch cắt các đám") return reportCutSchedule(chatId);
  if (textRaw === "💊 Ghi nhận ĐI THUỐC") return showThuocMenu(chatId);
  if (textRaw === "🕸️ Ghi nhận TÁCH LƯỚI") return showTachLuoiMenu(chatId);
  if (textRaw === "📊 THỐNG KÊ MÙA VỤ") return showIncomeHubMenu(chatId);
  if (textRaw === "✏️ Sửa / 🗑️ Xóa dữ liệu") return showEditDeleteListMenu(chatId);

  // Vẫn hỗ trợ nếu bấm/gõ tên nút cũ
  if (textRaw === "📅 Thống kê tháng này") return reportMonth(chatId);
  if (textRaw === "🔁 Thống kê theo VÒNG") return reportByVong(chatId);
  if (textRaw === "💰 TỔNG THU VỤ MÙA") return reportSeasonTotal(chatId);
  if (textRaw === "📋 Lệnh cắt đã gửi") return reportCommandList(chatId);
  if (textRaw === "📂 XEM DỮ LIỆU VỤ CŨ") return reportLegacySeason(chatId);
  if (textRaw === "ℹ️ Hướng dẫn cú pháp") return sendHelp(chatId);
  if (textRaw === "🚢 Mốc Hạ thủy / Thả lưới") return showHaThuyMenu(chatId);
  if (textRaw === "🌀 Tránh bão / Nghỉ gió") return showNghiBienMenu(chatId);
  if (textRaw === "➕ Thêm/Sửa Đám & Lưới") return showAddDamMenu(chatId);

  // ====== XỬ LÝ TRẠNG THÁI CHỜ SỬA (PENDING EDIT) ======
  const pEdit = getPendingEdit(chatId);
  if (pEdit) {
    if (pEdit.mode === "TACH_ASK_COUNT") {
      const count = Number(textRaw.trim());
      if (!Number.isFinite(count) || count <= 0) {
        await send(
          chatId,
          "❌ Vui lòng nhập số dây Kabeki muốn tách (VD: 10).",
          { reply_markup: buildMainKeyboard() }
        );
        return;
      }
      clearPendingEdit(chatId);
      const dams = getActiveDams();
      const inline_keyboard = [];
      for (let i = 0; i < dams.length; i += 2) {
        const row = [
          {
            text: `➡️ Sang Đám ${dams[i]}`,
            callback_data: `TACH_TO:${pEdit.sourceDam}:${count}:${dams[i]}`,
          },
        ];
        if (dams[i + 1]) {
          row.push({
            text: `➡️ Sang Đám ${dams[i + 1]}`,
            callback_data: `TACH_TO:${pEdit.sourceDam}:${count}:${dams[i + 1]}`,
          });
        }
        inline_keyboard.push(row);
      }
      inline_keyboard.push([
        {
          text: "➕ Sang Đám MỚI (gõ tên, VD: B24)",
          callback_data: `TACH_TO_NEW:${pEdit.sourceDam}:${count}`,
        },
      ]);
      inline_keyboard.push([{ text: "❌ Hủy", callback_data: "CANCEL_ACTION" }]);

      await send(
        chatId,
        `🕸️ ĐÃ CHỌN TÁCH ${count} DÂY KABEKI (từ ${pEdit.sourceDam})\n• Chuyển đi: ${count * 4} đường | Ở lại gốc: ${count} đường\n\n👉 Bước 3: Chọn **ĐÁM ĐÍCH** nhận ${count * 4} đường bên dưới:`,
        { reply_markup: { inline_keyboard } }
      );
      return;
    }

    if (pEdit.mode === "TACH_NEW_DEST_NAME") {
      const destDam = textRaw.trim().toUpperCase().replace(/\s+/g, "");
      if (!destDam) {
        await send(chatId, "❌ Vui lòng nhập tên đám mới (VD: B24).", {
          reply_markup: buildMainKeyboard(),
        });
        return;
      }
      clearPendingEdit(chatId);
      return recordTachKabeki(
        pEdit.count,
        destDam,
        kst(),
        chatId,
        userName,
        pEdit.sourceDam
      );
    }

    if (pEdit.mode === "EDIT_DATE") {
      const d = parseCustomDate(textRaw, false);
      clearPendingEdit(chatId);
      return applyEditRowDate(pEdit.rowNumber1Based, ymd(d), chatId);
    }
    if (pEdit.mode === "THUOC_PARTIAL") {
      const parts = textRaw.split(/\s+/);
      let gDelta = null;
      let dateToken = null;
      for (const p of parts) {
        if (/^\d+g$/i.test(p)) gDelta = Number(p.slice(0, -1));
        else if (/^\d+$/.test(p) && !gDelta) gDelta = Number(p);
        else if (/^\d+d$/i.test(p) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(p)) {
          dateToken = p;
        }
      }
      if (!gDelta || gDelta <= 0) {
        await send(
          chatId,
          "❌ Vui lòng nhập số đường đã đi thuốc (VD: 30 hoặc 30 15/11).",
          { reply_markup: buildMainKeyboard() }
        );
        return;
      }
      clearPendingEdit(chatId);
      const dateObj = parseCustomDate(dateToken, false);
      return recordDiThuoc([pEdit.bai], dateObj, chatId, userName, gDelta);
    }
    if (pEdit.mode === "CUT_QUICK_ENTRY") {
      const candidate = /^\d/.test(textRaw) ? `${pEdit.bai} ${textRaw}` : textRaw;
      const parsedCut = parseWorkLine(candidate);
      if (!parsedCut || parsedCut.type !== "WORK") {
        await send(
          chatId,
          `❌ Cú pháp chưa đúng. Hãy nhập dạng: 70b 250k hoặc 30g 45b 250k`,
          { reply_markup: buildMainKeyboard() }
        );
        return;
      }
      clearPendingEdit(chatId);
      await handleWorkEntry(parsedCut, chatId, userName);
      if (pEdit.autoThuoc) {
        const dObj = parseCustomDate(parsedCut.dateToken, false);
        await recordDiThuoc([parsedCut.bai], dObj, chatId, userName, parsedCut.gDelta || null);
      }
      return;
    }
    if (pEdit.mode === "EDIT_WORK") {
      const candidate = /^\d/.test(textRaw) ? `${pEdit.bai} ${textRaw}` : textRaw;
      const parsedEdit = parseWorkLine(candidate);
      if (!parsedEdit || parsedEdit.type !== "WORK") {
        await send(
          chatId,
          `❌ Cú pháp sửa chưa đúng. Hãy nhập dạng: 50b 220k hoặc 30g 40b 210k`,
          { reply_markup: buildMainKeyboard() }
        );
        return;
      }
      clearPendingEdit(chatId);
      return applyEditRowWork(pEdit.rowNumber1Based, parsedEdit, chatId, userName);
    }
  }

  if (textRaw === "✏️ Sửa dòng gần nhất") {
    await send(
      chatId,
      `✏️ SỬA DÒNG GẦN NHẤT\nBạn gõ: sua <cú pháp mới>\nVí dụ:\n• sua A 60b 220k\n• sua A 30g 40b 220k`,
      { reply_markup: buildMainKeyboard() }
    );
    return;
  }

  if (textRaw === "🗑️ Xóa dòng gần nhất") {
    const inline_keyboard = [
      [
        { text: "🗑️ XÁC NHẬN XÓA NGAY", callback_data: "CONFIRM_DEL_LAST" },
        { text: "❌ HỦY", callback_data: "CANCEL_ACTION" },
      ],
    ];
    await send(
      chatId,
      "⚠️ Bạn có chắc chắn muốn xóa dòng gần nhất không?",
      { reply_markup: { inline_keyboard } }
    );
    return;
  }

  // ====== LỆNH GÕ TEXT: KHỞI VỤ & KỸ THUẬT ======

  // Hạ thủy
  if (/^ha\s*thuy(\s+.*)?$/i.test(textRaw)) {
    const parts = textRaw.split(/\s+/);
    const dateToken = parts[2] || parts[1];
    const dateObj = parseCustomDate(dateToken, false);
    return recordHaThuy(dateObj, chatId, userName);
  }

  // Thả lưới
  if (/^tha\s*luoi\s+/i.test(textRaw)) {
    const body = textRaw.replace(/^tha\s*luoi\s+/i, "").trim();
    const parts = body.split(/\s+/);
    const dam = parts[0]?.toUpperCase() || "A";
    let loaiLuoi = "Lưới Nhà Máy";
    let soDay = DEFAULT_NHA_MAY_DAY;
    let dateToken = null;

    for (let i = 1; i < parts.length; i++) {
      const p = parts[i];
      if (/^(nm|nhamay|tn|tunhien|so|hao|luoiso)$/i.test(p)) {
        loaiLuoi = normalizeLoaiLuoi(p);
      } else if (/^\d+$/.test(p) && Number(p) > 0) {
        soDay = Number(p);
      } else if (/^\d+d$/i.test(p) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(p)) {
        dateToken = p;
      }
    }
    const dateObj = parseCustomDate(dateToken, false);
    return recordThaLuoi(dam, loaiLuoi, soDay, dateObj, chatId, userName);
  }

  // Thả thêm lưới vào bãi (VD: tha them A22 18 nm)
  if (/^tha\s*them\s+/i.test(textRaw)) {
    const body = textRaw.replace(/^tha\s*them\s+/i, "").trim();
    const parts = body.split(/\s+/);
    const dam = parts[0] || "";
    const addDay = Number(parts[1] || 0);
    const loaiStr = parts[2] || "";
    const dateObj = parseCustomDate(parts[3] || null, false);
    return recordThaThem(dam, addDay, loaiStr, dateObj, chatId, userName);
  }

  // Thả thêm Kabeki (VD: them kabeki 20)
  if (/^them\s*(?:kabeki|kbk)\s+/i.test(textRaw)) {
    const body = textRaw.replace(/^them\s*(?:kabeki|kbk)\s+/i, "").trim();
    const parts = body.split(/\s+/);
    const soKbk = Number(parts[0] || 0);
    const dateObj = parseCustomDate(parts[1] || null, false);
    return recordThemKabeki(soKbk, dateObj, chatId, userName);
  }

  // Tách Kabeki (VD: tach kabeki 10 A14 | tach kbk 10)
  if (/^(?:tach\s*(?:kabeki|kbk)|kbk)\s+/i.test(textRaw)) {
    const body = textRaw
      .replace(/^tach\s*(?:kabeki|kbk)\s+/i, "")
      .replace(/^kbk\s+/i, "")
      .trim();
    const parts = body.split(/\s+/);
    const soKbk = Number(parts[0] || 0);
    let targetDam = null;
    let dateToken = null;
    for (let i = 1; i < parts.length; i++) {
      const p = parts[i];
      if (/^\d+d$/i.test(p) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(p)) {
        dateToken = p;
      } else {
        targetDam = p;
      }
    }
    const dateObj = parseCustomDate(dateToken, false);
    return recordTachKabeki(soKbk, targetDam, dateObj, chatId, userName);
  }

  // Tách lưới
  if (/^(?:tach\s*luoi|tach)\s+/i.test(textRaw)) {
    const body = textRaw.replace(/^tach\s*luoi\s+/i, "").replace(/^tach\s+/i, "").trim();
    const parts = body.split(/\s+/);
    const dam = parts[0]?.toUpperCase() || "A";
    const dateObj = parseCustomDate(parts[1] || null, false);
    return recordTachLuoi(dam, dateObj, chatId, userName);
  }

  // Đi thuốc (hỗ trợ cả đám thuần số như "34" và đi sạch/đi dỡ: thuoc 34 60g 16/12 | thuoc A27 | thuoc A27 30 | thuoc A27 30g 15/11)
  if (/^(?:di\s*thuoc|thuoc)\s+/i.test(textRaw)) {
    const body = textRaw.replace(/^di\s*thuoc\s+/i, "").replace(/^thuoc\s+/i, "").trim();
    const parts = body.split(/\s+/).filter(Boolean);
    const hasExplicitG = parts.some((tok) => /^\d+g$/i.test(tok));
    let dateToken = null;
    let gDelta = null;
    const damList = [];

    for (const p of parts) {
      const u = p.toUpperCase();
      if (/^\d+d$/i.test(p) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(p)) {
        dateToken = p;
      } else if (/^\d+g$/i.test(p)) {
        gDelta = Number(p.slice(0, -1));
      } else if (/^\d+$/.test(p)) {
        const isKnownNumDam = Boolean(DAMS_CONFIG?.[u] || MAX_DAY?.[u]);
        if (damList.length === 0 && (isKnownNumDam || hasExplicitG)) {
          damList.push(u);
        } else {
          gDelta = Number(p);
        }
      } else if (!/^\d+(?:\.\d+)?[GBKD]$/i.test(u)) {
        damList.push(u);
      }
    }
    if (!damList.length) {
      return send(
        chatId,
        "⚠️ Chưa rõ tên đám đi thuốc! Vui lòng ghi rõ tên đám (VD: `thuoc A27` hoặc `thuoc 34 60g 16/12`).",
        { parse_mode: "Markdown" }
      );
    }
    const dateObj = parseCustomDate(dateToken, false);
    return recordDiThuoc(damList, dateObj, chatId, userName, gDelta);
  }

  // Tránh bão
  if (/^(?:tranh\s*bao|nghi\s*bao|bao)(\s+.*)?$/i.test(textRaw)) {
    const parts = textRaw.split(/\s+/);
    let days = 1;
    let dateToken = null;
    for (const p of parts) {
      if (/^\d+d$/i.test(p) || /^\d{1,2}\/\d{1,2}(\/\d{4})?$/.test(p)) dateToken = p;
      else if (/^\d+$/.test(p)) days = Number(p);
    }
    const dateObj = parseCustomDate(dateToken, false);
    return recordNghiBien("BAO", days, dateObj, chatId, userName);
  }

  // Nghỉ gió / Làm bờ
  if (textRaw.toLowerCase() === "nghi gio" || textRaw.toLowerCase() === "nghỉ gió") {
    return recordNghiBien("GIO", 1, kst(), chatId, userName);
  }
  if (textRaw.toLowerCase() === "lam bo" || textRaw.toLowerCase() === "làm bờ") {
    return recordNghiBien("BO", 1, kst(), chatId, userName);
  }

  // Thêm đám / Sửa dây
  if (/^them\s+(?:dam|bai)\s+/i.test(textRaw)) {
    const body = textRaw.replace(/^them\s+(?:dam|bai)\s+/i, "").trim();
    const parts = body.split(/\s+/);
    const dam = parts[0].toUpperCase();
    let loai = "Lưới Nhà Máy";
    let soDay = DEFAULT_NHA_MAY_DAY;
    if (parts[1]) loai = normalizeLoaiLuoi(parts[1]);
    if (parts[2] && Number(parts[2]) > 0) soDay = Number(parts[2]);
    else if (loai === "Lưới Nhà Máy") soDay = DEFAULT_NHA_MAY_DAY;

    await upsertDamConfig(dam, { loaiLuoi: loai, soDay });
    await send(
      chatId,
      `✅ Đã thêm Đám ${dam} (${loai} - ${soDay} dây) cho Vụ mùa ${getSeasonDisplay()}.`,
      { reply_markup: buildMainKeyboard() }
    );
    return;
  }

  if (/^sua\s+day\s+/i.test(textRaw)) {
    const body = textRaw.replace(/^sua\s+day\s+/i, "").trim();
    const parts = body.split(/\s+/);
    const dam = parts[0]?.toUpperCase();
    const max = Number(parts[1]);
    if (!dam || !Number.isFinite(max) || max <= 0) {
      await send(chatId, "❌ Cú pháp: sua day <TênĐám> <SốDâyMới>", {
        reply_markup: buildMainKeyboard(),
      });
      return;
    }
    await upsertDamConfig(dam, { soDay: max });
    await send(chatId, `✅ Đã cập nhật Đám ${dam} thành ${max} dây.`, {
      reply_markup: buildMainKeyboard(),
    });
    return;
  }

  // Sửa dòng gần nhất
  if (textRaw.toLowerCase().startsWith("sua ")) {
    const newLine = textRaw.slice(4).trim();
    const parsed = parseWorkLine(newLine);
    if (!parsed || parsed.type !== "WORK") {
      await send(
        chatId,
        "❌ Cú pháp sửa chưa đúng. Ví dụ: sua A 60b 220k hoặc sua A 30g 40b 220k",
        { reply_markup: buildMainKeyboard() }
      );
      return;
    }

    const rows = await getSeasonDataRows();
    const idx = findLastWorkRowIndexForUserAndBai(rows, userName, parsed.bai);
    if (!idx) {
      await send(chatId, "❌ Không tìm thấy dòng gần nhất của bãi này để sửa.", {
        reply_markup: buildMainKeyboard(),
      });
      return;
    }

    const objs = rows.map(rowToObj);
    const rowIndex0 = idx - 2;
    const oldObj = rowToObj(rows[rowIndex0]);
    const objsWithoutOld = objs.filter((_, i) => i !== rowIndex0);

    const workDate = parseCustomDate(parsed.dateToken, true);
    const dateYmd = ymd(workDate);
    const bc = baoChuan(parsed.b);
    const won = bc * parsed.k * 1000;

    const { max, newProgress, tinhHinh, vong } = buildWorkProgress({
      allObjs: objsWithoutOld,
      bai: parsed.bai,
      gDelta: parsed.gDelta,
    });

    const totalBefore = objsWithoutOld.reduce((s, o) => s + (o.won || 0), 0);
    const totalToNow = totalBefore + won;

    const newRow = [
      oldObj.ts || new Date().toISOString(),
      dateYmd,
      userName,
      parsed.bai,
      newProgress,
      max,
      tinhHinh,
      parsed.b,
      bc,
      parsed.k,
      won,
      parsed.note || oldObj.note || "",
    ];

    await updateSeasonDataRow(idx, newRow);

    const text =
`✏️ ĐÃ CẬP NHẬT DÒNG GẦN NHẤT:
--- 🌊 SỔ KIM (Vòng: ${vong}) ---
📅 Ngày: ${fmtDayVN(workDate)}
📍 Đám: ${parsed.bai}
✂️ Tình hình: ${tinhHinh} (${newProgress}/${max} dây)
📦 Sản lượng: ${parsed.b} bao (≈ ${bc} bao chuẩn)
💰 Giá: ${parsed.k}k
💵 THU: ${won.toLocaleString()} ₩
🏆 TỔNG THU VỤ: ${moneyToTrieu(totalToNow)} ₩`.trim();

    await send(chatId, text, { reply_markup: buildMainKeyboard() });
    return;
  }

  // Tiếp nối nhiều đám (TIEP)
  const tiep = parseTiepMultiLine(textRaw);
  if (tiep && Array.isArray(tiep) && tiep.length) {
    const rows = await getSeasonDataRows();
    const objs = rows.map(rowToObj);

    for (const one of tiep) {
      const lastDelta = computeLastPartialDelta(objs, one.bai);
      if (!lastDelta) {
        await send(
          chatId,
          `⚠️ ${one.bai} đang CẮT SẠCH hoặc chưa có dữ liệu cắt dỡ để "Tiep".`,
          { reply_markup: buildMainKeyboard() }
        );
        continue;
      }
      await processWorkEntry(
        {
          type: "WORK",
          bai: one.bai,
          gDelta: lastDelta,
          b: one.b,
          k: one.k,
          dateToken: one.dateToken,
          note: one.note ? `[Tiep] ${one.note}` : "[Tiep]",
        },
        chatId,
        userName
      );
    }
    return;
  }

  // Nhiều đám cùng lúc
  const multi = parseMultiWorkLine(textRaw);
  if (multi && Array.isArray(multi) && multi.length) {
    let totalWon = 0;
    let totalB = 0;
    const bais = [];
    let usedK = multi[0].k;

    for (const one of multi) {
      await processWorkEntry(one, chatId, userName);
      totalB += one.b;
      totalWon += baoChuan(one.b) * one.k * 1000;
      if (!bais.includes(one.bai)) bais.push(one.bai);
    }

    const summaryText =
`✨ TỔNG KẾT LỆNH NHIỀU ĐÁM:
📍 Các đám: ${bais.join(", ")}
📦 Tổng bao: ${totalB} bao (≈ ${baoChuan(totalB)} bao chuẩn)
💰 Giá: ${usedK}k
💵 TỔNG TIỀN ĐỢT NÀY: ${totalWon.toLocaleString()} ₩ (${moneyToTrieu(totalWon)})`;

    await send(chatId, summaryText, { reply_markup: buildMainKeyboard() });
    return;
  }

  // Cắt đơn đám
  const parsed = parseWorkLine(textRaw);
  if (parsed && parsed.type === "WORK") {
    await processWorkEntry(parsed, chatId, userName);
    return;
  }

  // Sai cú pháp
  await send(
    chatId,
    `❌ Nhập sai cú pháp rồi bạn ơi 😅\n\nVí dụ các lệnh thường dùng:\n• Cắt sạch: A 60b 220k\n• Cắt dỡ: A 30g 40b 220k\n\n👉 Bạn hãy bấm các nút trên màn hình để thao tác một chạm mà không cần gõ lệnh nhé!`,
    { reply_markup: buildMainKeyboard() }
  );
}

/* ================== WEBHOOK ================== */
app.get("/", (_, res) => res.send("KIM BOT OK - " + VERSION));
app.get("/ping", (_, res) =>
  res.json({ ok: true, version: VERSION, season: getSeasonDisplay() })
);

const webhookChatQueues = new Map();
function enqueueWebhookForChat(chatKey, taskFn) {
  const prev = webhookChatQueues.get(chatKey) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(taskFn)
    .catch((e) => console.error("WEBHOOK ERROR:", e?.message || e))
    .finally(() => {
      if (webhookChatQueues.get(chatKey) === next) {
        webhookChatQueues.delete(chatKey);
      }
    });
  webhookChatQueues.set(chatKey, next);
}

app.post("/webhook", (req, res) => {
  res.sendStatus(200);
  const body = req.body;
  const chatKey = String(
    body?.callback_query?.message?.chat?.id ||
      body?.message?.chat?.id ||
      "global"
  );
  enqueueWebhookForChat(chatKey, async () => {
    if (body?.callback_query) {
      await handleCallbackQuery(body.callback_query);
      return;
    }
    if (body?.message) {
      await handleTextMessage(body.message);
      return;
    }
  });
});

/* ================== REST API CHO APP ANDROID ĐẾM DÂY ================== */
const APP_API_KEY = String(process.env.APP_API_KEY || CONFIRM_CODE || "2525").trim();

function verifyAppApiKey(req, res) {
  const provided = String(
    req.headers["x-api-key"] || req.query.key || req.body?.apiKey || ""
  ).trim();
  if (!APP_API_KEY || provided === APP_API_KEY) {
    return true;
  }
  res.status(401).json({ ok: false, error: "Sai mã API Key" });
  return false;
}

app.get("/api/dams", async (req, res) => {
  if (!verifyAppApiKey(req, res)) return;
  try {
    await loadConfigFromSheet();
    const rows = await getSeasonDataRows(req.query.refresh === "1");
    const objs = rows.map(rowToObj);

    const dams = Object.keys(DAMS_CONFIG)
      .filter((k) => k.toUpperCase() !== "KABEKI")
      .map((damKey) => {
        const damU = damKey.toUpperCase();
        const cfg = DAMS_CONFIG[damU] || {};
        const cutSt = computeBaiState(objs, damU);
        const thuocSt = computeThuocState(objs, damU);
        const nextCutDate = cutSt.lastCleanDate
          ? addDaysYmd(cutSt.lastCleanDate, CUT_INTERVAL_DAYS)
          : "";
        return {
          bai: damU,
          loaiLuoi: cfg.loaiLuoi || "Lưới Nhà Máy",
          soDay: Number(cfg.soDay || cutSt.max || 0),
          cutProgress: Number(cutSt.progress || 0),
          cutRemaining: Math.max(0, Number(cutSt.max || 0) - Number(cutSt.progress || 0)),
          cutVong: Number(cutSt.currentVong || 1),
          lastCleanCutDate: cutSt.lastCleanDate || "",
          nextCutDate,
          thuocProgress: Number(thuocSt.progress || 0),
          thuocRemaining: Math.max(0, Number(thuocSt.max || 0) - Number(thuocSt.progress || 0)),
          thuocLan: Number(thuocSt.currentLan || 1),
          lastThuocDate: cfg.ngayThuocCuoi || thuocSt.lastCleanDate || "",
        };
      });

    res.json({
      ok: true,
      version: VERSION,
      season: getSeasonDisplay(),
      dams,
    });
  } catch (e) {
    console.error("API /api/dams ERROR:", e?.message || e);
    res.status(500).json({ ok: false, error: e?.message || "Server error" });
  }
});

app.post("/api/report", async (req, res) => {
  if (!verifyAppApiKey(req, res)) return;
  try {
    const action = String(req.body?.action || "CUT").toUpperCase();
    const damU = String(req.body?.dam || "").trim().toUpperCase();
    const lines = Math.max(0, Number(req.body?.lines || 0));
    const bao = Math.max(0, Number(req.body?.bao || 0));
    const giaK = Math.max(0, Number(req.body?.giaK || 0));
    const userName = String(req.body?.userName || "App Đếm Dây").trim();
    const note = String(req.body?.note || "").trim();
    const targetChatId = String(
      req.body?.chatId || process.env.DEFAULT_CHAT_ID || ""
    ).trim();

    if (!damU || lines <= 0) {
      return res.status(400).json({ ok: false, error: "Thiếu tên đám hoặc số dây > 0" });
    }

    await loadConfigFromSheet();
    const nowKst = kst(new Date());
    const dateYmd = ymd(nowKst);
    const rows = await getSeasonDataRows(true);
    const objs = rows.map(rowToObj);

    if (action === "THUOC") {
      const cfg = DAMS_CONFIG[damU] || {};
      const st = computeThuocState(objs, damU);
      const max = st.max || Number(cfg.soDay || DEFAULT_NHA_MAY_DAY);
      const lan = st.currentLan;
      const newProgress = Math.min(max, Number(st.progress || 0) + lines);
      const tinhHinh = newProgress >= max ? "Đi thuốc sạch" : "Đi thuốc dỡ";

      let kcMsg = "";
      if (tinhHinh === "Đi thuốc sạch") {
        if (st.lastCleanDate) {
          const kc = diffDays(st.lastCleanDate, dateYmd);
          kcMsg = `Lần ${lan} (${newProgress}/${max}đ) - Cách Lần ${lan - 1} (${st.lastCleanDate}): ${kc} ngày`;
        } else {
          kcMsg = `Lần ${lan} (${newProgress}/${max}đ)`;
        }
        await upsertDamConfig(damU, { ngayThuocCuoi: dateYmd });
      } else {
        const remain = Math.max(0, max - newProgress);
        kcMsg = `Lần ${lan} (Đi dỡ ${newProgress}/${max}đ - còn ${remain}đ)`;
      }

      const fullNote = note ? `${kcMsg} | ${note}` : kcMsg;
      await appendSeasonDataRow([
        new Date().toISOString(),
        dateYmd,
        userName,
        damU,
        newProgress,
        max,
        tinhHinh,
        0,
        0,
        0,
        0,
        fullNote,
      ]);

      const telegramText =
        `💊 ĐÃ GHI NHẬN ĐI THUỐC (Từ App Đếm Dây)\n📅 Ngày: ${fmtDayVN(nowKst)}\n• Bãi ${damU}: ${fullNote}`;
      if (targetChatId && BOT_TOKEN) {
        await send(targetChatId, telegramText, { reply_markup: buildMainKeyboard() }).catch(() => {});
      }

      return res.json({
        ok: true,
        action: "THUOC",
        dam: damU,
        tinhHinh,
        newProgress,
        max,
        message: `Đã ghi nhận ${tinhHinh} đám ${damU} (${newProgress}/${max} dây)`,
      });
    }

    // Mặc định: Cắt kim (CUT)
    if (!MAX_DAY[damU]) {
      await upsertDamConfig(damU, {
        loaiLuoi: "Lưới Nhà Máy",
        soDay: Math.max(lines, DEFAULT_NHA_MAY_DAY),
      });
    }

    const { max, newProgress, tinhHinh, vong } = buildWorkProgress({
      allObjs: objs,
      bai: damU,
      gDelta: lines,
    });
    const bc = baoChuan(bao);
    const won = bc * giaK * 1000;
    const totalBefore = objs.reduce((s, o) => s + (o.won || 0), 0);
    const totalToNow = totalBefore + won;
    const stBefore = computeBaiState(objs, damU);
    const forecast =
      tinhHinh === "Cắt sạch"
        ? addDaysYmd(dateYmd, CUT_INTERVAL_DAYS)
        : stBefore.lastCleanDate
        ? addDaysYmd(stBefore.lastCleanDate, CUT_INTERVAL_DAYS)
        : "";

    await appendSeasonDataRow([
      new Date().toISOString(),
      dateYmd,
      userName,
      damU,
      newProgress,
      max,
      tinhHinh,
      bao,
      bc,
      giaK,
      won,
      note || "Gửi từ App Đếm Dây",
    ]);

    const cfg = DAMS_CONFIG[damU];
    const telegramText =
      `--- 🌊 SỔ KIM (Vòng: ${vong}) [Từ App] ---\n📅 Ngày: ${fmtDayVN(nowKst)}\n📍 Đám: ${damU} (${cfg?.loaiLuoi || "Lưới Nhà Máy"})\n✂️ Tình hình: ${tinhHinh} (${newProgress}/${max} dây)\n📦 Sản lượng: ${bao} bao lớn (≈ ${bc} bao chuẩn)\n💰 Giá: ${giaK}k\n💵 THU HÔM NAY: ${Number(won).toLocaleString()} ₩\n🏆 TỔNG THU VỤ NÀY: ${moneyToTrieu(totalToNow)} ₩${note ? `\n📝 ${note}` : ""}${forecast ? `\n(Dự kiến cắt lại: ${forecast})` : ""}`;

    if (targetChatId && BOT_TOKEN) {
      await send(targetChatId, telegramText, { reply_markup: buildMainKeyboard() }).catch(() => {});
    }

    return res.json({
      ok: true,
      action: "CUT",
      dam: damU,
      tinhHinh,
      newProgress,
      max,
      vong,
      won,
      forecast,
      message: `Đã ghi nhận ${tinhHinh} đám ${damU} (${newProgress}/${max} dây)`,
    });
  } catch (e) {
    console.error("API /api/report ERROR:", e?.message || e);
    res.status(500).json({ ok: false, error: e?.message || "Server error" });
  }
});

/* ================== REST API MỞ RỘNG v8: ĐẦY ĐỦ CHỨC NĂNG NHƯ TELEGRAM BOT ================== */
app.get("/api/full-state", async (req, res) => {
  if (!verifyAppApiKey(req, res)) return;
  try {
    await loadConfigFromSheet();
    const rows = await getSeasonDataRows(req.query.refresh === "1");
    const objs = rows.map((r, idx) => ({ ...rowToObj(r), rowNum: idx + 2 }));
    const kabeki = getKabekiStats(objs);

    const dams = Object.keys(DAMS_CONFIG)
      .filter((k) => k.toUpperCase() !== "KABEKI")
      .map((damKey) => {
        const damU = damKey.toUpperCase();
        const cfg = DAMS_CONFIG[damU] || {};
        const cutSt = computeBaiState(objs, damU);
        const thuocSt = computeThuocState(objs, damU);
        const nextCutDate = cutSt.lastCleanDate
          ? addDaysYmd(cutSt.lastCleanDate, CUT_INTERVAL_DAYS)
          : "";
        return {
          bai: damU,
          loaiLuoi: cfg.loaiLuoi || "Lưới Nhà Máy",
          soDay: Number(cfg.soDay || cutSt.max || 0),
          note: cfg.ghiChu || "",
          cutProgress: Number(cutSt.progress || 0),
          cutRemaining: Math.max(0, Number(cutSt.max || 0) - Number(cutSt.progress || 0)),
          cutVong: Number(cutSt.currentVong || 1),
          lastCleanCutDate: cutSt.lastCleanDate || "",
          nextCutDate,
          thuocProgress: Number(thuocSt.progress || 0),
          thuocRemaining: Math.max(0, Number(thuocSt.max || 0) - Number(thuocSt.progress || 0)),
          thuocLan: Number(thuocSt.currentLan || 1),
          lastThuocDate: cfg.ngayThuocCuoi || thuocSt.lastCleanDate || "",
        };
      });

    const nowYm = ymd(kst()).slice(0, 7);
    let totalWon = 0, totalBao = 0, totalBaoChuan = 0, monthWon = 0, monthBao = 0;
    const vongMap = {};
    const assigned = assignVongAll(objs);
    for (const o of assigned) {
      if (isWorkRow(o)) {
        totalWon += Number(o.won || 0);
        totalBao += Number(o.bao || 0);
        totalBaoChuan += Number(o.baoChuan || 0);
        if (String(o.date || "").startsWith(nowYm)) {
          monthWon += Number(o.won || 0);
          monthBao += Number(o.bao || 0);
        }
        const vKey = `Vòng ${o.vong || 1}`;
        if (!vongMap[vKey]) vongMap[vKey] = { vong: o.vong || 1, won: 0, bao: 0, count: 0 };
        vongMap[vKey].won += Number(o.won || 0);
        vongMap[vKey].bao += Number(o.bao || 0);
        vongMap[vKey].count += 1;
      }
    }

    const recentLogs = objs
      .filter((o) => o.date || o.tinhHinh)
      .slice(-30)
      .reverse()
      .map((o) => ({
        rowNum: o.rowNum,
        date: o.date || "",
        user: o.user || "",
        bai: o.bai || "",
        progress: Number(o.progress || 0),
        max: Number(o.max || 0),
        tinhHinh: o.tinhHinh || "",
        bao: Number(o.bao || 0),
        baoChuan: Number(o.baoChuan || 0),
        giaK: Number(o.giaK || 0),
        won: Number(o.won || 0),
        note: o.note || "",
      }));

    res.json({
      ok: true,
      version: VERSION,
      season: getSeasonDisplay(),
      dams,
      kabeki,
      stats: {
        totalWon,
        totalBao,
        totalBaoChuan,
        monthYm: nowYm,
        monthWon,
        monthBao,
        byVong: Object.values(vongMap).sort((a, b) => a.vong - b.vong),
      },
      recentLogs,
    });
  } catch (e) {
    console.error("API /api/full-state ERROR:", e?.message || e);
    res.status(500).json({ ok: false, error: e?.message || "Server error" });
  }
});

app.get("/api/raw-sheet", async (req, res) => {
  if (!verifyAppApiKey(req, res)) return;
  try {
    const seasonKey = getSeasonKey();
    const cfgName = getConfigSheetName(seasonKey);
    const dataName = getDataSheetName(seasonKey);
    const [cfgResp, dataRowsRaw, legacyRowsRaw] = await Promise.all([
      sheets.spreadsheets.values.get({
        spreadsheetId: GOOGLE_SHEET_ID,
        range: `${cfgName}!A2:G`,
      }),
      getSeasonDataRows(true),
      getLegacyDataRows().catch(() => []),
    ]);
    await loadConfigFromSheet();
    const cfgRows = (cfgResp.data.values || [])
      .filter((r) => r && String(r[0] || "").trim() && !/^\d+(?:\.\d+)?[GBKD]$/i.test(String(r[0] || "").trim()))
      .map((r) => {
        const out = [];
        for (let c = 0; c < 7; c++) out.push(r[c] != null ? String(r[c]) : "");
        return out;
      });
    const dataRows = (dataRowsRaw || []).map((r, idx) => {
      const cols = [];
      for (let c = 0; c < 12; c++) cols.push(r && r[c] != null ? String(r[c]) : "");
      return { rowNum: idx + 2, cols };
    });
    const legacyRows = (legacyRowsRaw || []).map((r) => {
      const cols = [];
      for (let c = 0; c < 12; c++) cols.push(r && r[c] != null ? String(r[c]) : "");
      return cols;
    });
    let earlySeasonRows = [];
    try {
      const earlyResp = await sheets.spreadsheets.values.get({
        spreadsheetId: GOOGLE_SHEET_ID,
        range: `DAU_MUA_${seasonKey}!A2:L`,
      });
      earlySeasonRows = (earlyResp.data.values || []).map((r) => {
        const cols = [];
        for (let c = 0; c < 12; c++) cols.push(r && r[c] != null ? String(r[c]) : "");
        return cols;
      });
    } catch (_) {}
    res.json({
      ok: true,
      source: "GOOGLE_SHEET_LIVE",
      season: seasonKey.replace("_", "-"),
      configRows: cfgRows,
      dataRows,
      legacyRows,
      earlySeasonRows,
    });
  } catch (e) {
    console.error("API /api/raw-sheet ERROR:", e?.message || e);
    res.status(500).json({ ok: false, error: e?.message || "Server error" });
  }
});

app.post("/api/action", async (req, res) => {
  if (!verifyAppApiKey(req, res)) return;
  try {
    const type = String(req.body?.type || "").toUpperCase();
    const userName = String(req.body?.userName || "App Tàu Bu Quang").trim();
    const nowKst = kst(new Date());
    const dateYmd = String(req.body?.date || ymd(nowKst)).trim();
    await loadConfigFromSheet();

    if (type === "NGHI_BIEN") {
      const reason = String(req.body?.reason || "Tránh bão").trim();
      const days = Math.max(1, Number(req.body?.days || 1));
      await appendSeasonDataRow([
        new Date().toISOString(), dateYmd, userName, "TOÀN TÀU",
        0, 0, `${reason} (${days} ngày)`, 0, 0, 0, 0,
        String(req.body?.note || "Gửi từ App Tàu Bu Quang"),
      ]);
      return res.json({ ok: true, message: `Đã ghi nhận ${reason} (${days} ngày)` });
    }

    if (type === "HA_THUY") {
      await appendSeasonDataRow([
        new Date().toISOString(), dateYmd, userName, "TOÀN TÀU",
        0, 0, "Hạ thủy", 0, 0, 0, 0,
        String(req.body?.note || "Hạ thủy tàu Bu Quang"),
      ]);
      return res.json({ ok: true, message: "Đã ghi nhận mốc Hạ thủy hôm nay" });
    }

    if (type === "TACH_LUOI") {
      const fromDam = String(req.body?.from || "KABEKI").trim().toUpperCase();
      const toDam = String(req.body?.to || "").trim().toUpperCase();
      const lines = Math.max(1, Number(req.body?.lines || 0));
      if (!toDam) return res.status(400).json({ ok: false, error: "Thiếu đám đích" });
      const curCfg = DAMS_CONFIG[toDam] || { loaiLuoi: "Lưới Nhà Máy", soDay: 0 };
      const newTotal = Number(curCfg.soDay || 0) + lines;
      await upsertDamConfig(toDam, { soDay: newTotal, loaiLuoi: curCfg.loaiLuoi || "Lưới Nhà Máy" });
      await appendSeasonDataRow([
        new Date().toISOString(), dateYmd, userName, toDam,
        lines, newTotal, "Tách lưới", 0, 0, 0, 0,
        `Tách ${lines} đường từ ${fromDam} sang ${toDam}`,
      ]);
      return res.json({ ok: true, message: `Đã tách ${lines} đường từ ${fromDam} sang ${toDam} (tổng ${newTotal}đ)` });
    }

    if (type === "UPSERT_DAM") {
      const dam = String(req.body?.dam || "").trim().toUpperCase();
      const soDay = Math.max(1, Number(req.body?.soDay || 0));
      const loaiLuoi = String(req.body?.loaiLuoi || "Lưới Nhà Máy").trim();
      const note = String(req.body?.note || "").trim();
      const ngayThuocCuoi = req.body?.ngayThuocCuoi != null ? String(req.body.ngayThuocCuoi).trim() : undefined;
      if (!dam || /^\d+(?:\.\d+)?[GBKD]$/i.test(dam)) return res.status(400).json({ ok: false, error: "Tên đám không hợp lệ" });
      const patch = { soDay, loaiLuoi };
      if (note) patch.note = note;
      if (ngayThuocCuoi !== undefined) patch.ngayThuocCuoi = ngayThuocCuoi;
      await upsertDamConfig(dam, patch);
      return res.json({ ok: true, message: `Đã lưu đám ${dam} (${soDay} dây)` });
    }

    if (type === "DELETE_CONFIG_DAM") {
      const targetDam = String(req.body?.dam || "").trim().toUpperCase();
      if (!targetDam) return res.status(400).json({ ok: false, error: "Thiếu tên đám cần xóa" });
      const seasonKey = getSeasonKey();
      const cfgName = getConfigSheetName(seasonKey);
      const r = await sheets.spreadsheets.values.get({
        spreadsheetId: GOOGLE_SHEET_ID,
        range: `${cfgName}!A2:G`,
      });
      const cfgRows = r.data.values || [];
      let cleared = 0;
      for (let i = 0; i < cfgRows.length; i++) {
        const key = String(cfgRows[i]?.[0] || "").trim().toUpperCase();
        if (key === targetDam) {
          await sheets.spreadsheets.values.clear({
            spreadsheetId: GOOGLE_SHEET_ID,
            range: `${cfgName}!A${2 + i}:G${2 + i}`,
          });
          cleared++;
        }
      }
      await loadConfigFromSheet();
      return res.json({ ok: true, cleared, message: `Đã xóa ${cleared} dòng cấu hình ${targetDam}` });
    }

    if (type === "UPDATE_ROW_RAW") {
      const rowNum = Number(req.body?.rowNum || 0);
      const cols = req.body?.cols;
      if (rowNum < 2 || !Array.isArray(cols) || cols.length < 7) {
        return res.status(400).json({ ok: false, error: "Sai rowNum hoặc cols" });
      }
      const padded = [...cols];
      while (padded.length < 12) padded.push("");
      await updateSeasonDataRow(rowNum, padded.slice(0, 12));
      await getSeasonDataRows(true);
      return res.json({ ok: true, message: `Đã cập nhật dòng #${rowNum}` });
    }

    if (type === "DELETE_ROW") {
      const rowNum = Number(req.body?.rowNum || 0);
      if (rowNum < 2) return res.status(400).json({ ok: false, error: "Số dòng không hợp lệ" });
      const rows = await getSeasonDataRows(true);
      const idx0 = rowNum - 2;
      const oldBai = idx0 >= 0 && rows[idx0] ? rowToObj(rows[idx0]).bai : "";
      await clearSeasonDataRow(rowNum);
      await getSeasonDataRows(true);
      if (oldBai) await syncDamLatestDatesFromData(oldBai);
      return res.json({ ok: true, deletedRowNum: rowNum, bai: oldBai, message: `Đã xóa dòng #${rowNum}` });
    }

    if (type === "CLOSE_CUT_ROUND") {
      const bai = String(req.body?.bai || "").trim().toUpperCase();
      if (!bai) return res.status(400).json({ ok: false, error: "Thiếu tên đám" });
      const rows = await getSeasonDataRows(true);
      const allObjs = rows.map(rowToObj);
      const st = computeBaiState(allObjs, bai);
      const maxG = Math.max(1, Number(req.body?.maxG || st.max || getDamMax(bai) || 60));
      const prog = Math.max(0, Number(req.body?.progress != null ? req.body.progress : st.progress));
      const rem = Math.max(0, maxG - prog);
      const vong = Math.max(1, Number(req.body?.vong || st.currentVong || 1));
      const refDate = String(req.body?.date || st.lastWorkDate || dateYmd).trim();
      const tsIso = String(req.body?.ts || new Date().toISOString()).trim();
      const tinhHinh = String(req.body?.tinhHinh || `Cắt chốt xong vòng (dừng ${prog}/${maxG}đ)`).trim();
      const note = String(req.body?.note || `Chốt xong Vòng ${vong} (không cắt nốt ${rem}đ)`).trim();
      await appendSeasonDataRow([
        tsIso, refDate, userName, bai,
        0, maxG, tinhHinh, 0, 0, 0, 0, note,
      ]);
      await getSeasonDataRows(true);
      await syncDamLatestDatesFromData(bai);
      return res.json({ ok: true, bai, message: `Đã chốt xong Vòng ${vong} cho ${bai} (dừng ${prog}/${maxG}đ)` });
    }

    if (type === "DELETE_ROW_MATCH") {
      const rows = await getSeasonDataRows(true);
      const realRowNum = findRealRowNumOnSheet(rows, {
        ts: req.body?.ts,
        date: req.body?.date,
        bai: req.body?.bai,
        tinhHinh: req.body?.tinhHinh,
        dayG: req.body?.dayG,
        rowNum: req.body?.rowNum,
      });
      if (realRowNum < 2) {
        return res.json({ ok: true, alreadyGone: true, message: "Dòng này đã được xóa trước đó trên Google Sheet" });
      }
      const idx0 = realRowNum - 2;
      const oldBai = idx0 >= 0 && rows[idx0] ? rowToObj(rows[idx0]).bai : String(req.body?.bai || "").trim().toUpperCase();
      await clearSeasonDataRow(realRowNum);
      await getSeasonDataRows(true);
      if (oldBai) await syncDamLatestDatesFromData(oldBai);
      return res.json({ ok: true, deletedRowNum: realRowNum, bai: oldBai, message: `Đã xóa vĩnh viễn dòng #${realRowNum} (${oldBai}) trên Google Sheet` });
    }

    if (type === "EDIT_ROW_DATE") {
      const rowNum = Number(req.body?.rowNum || 0);
      const newDate = String(req.body?.newDate || "").trim();
      if (rowNum < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
        return res.status(400).json({ ok: false, error: "Sai số dòng hoặc định dạng ngày YYYY-MM-DD" });
      }
      const rows = await getSeasonDataRows(true);
      const idx = rowNum - 2;
      if (!rows[idx]) return res.status(404).json({ ok: false, error: "Không tìm thấy dòng" });
      const updated = [...rows[idx]];
      while (updated.length < 12) updated.push("");
      updated[1] = newDate;
      await updateSeasonDataRow(rowNum, updated);
      return res.json({ ok: true, message: `Đã đổi ngày dòng #${rowNum} sang ${newDate}` });
    }

    return res.status(400).json({ ok: false, error: "Loại thao tác không hỗ trợ: " + type });
  } catch (e) {
    console.error("API /api/action ERROR:", e?.message || e);
    res.status(500).json({ ok: false, error: e?.message || "Server error" });
  }
});

/* ================== KHỞI CHẠY SERVER ================== */
const PORT = process.env.PORT || 10000;

(async () => {
  try {
    await loadConfigFromSheet();
    await getSeasonDataRows(true); // Load sẵn data vào cache khi bot khởi động
  } catch (e) {
    console.log("Init cache warning:", e?.message || e);
  }
  app.listen(PORT, () =>
    console.log(
      `✅ KIM BOT TURBO READY on port ${PORT} | ${VERSION} | Vụ mùa: ${getSeasonDisplay()}`
    )
  );
})();

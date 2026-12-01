// backend/src/utils/wa-version.js
import {
  fetchLatestWaWebVersion,
  fetchLatestBaileysVersion,
} from "@whiskeysockets/baileys";

// Versi live terakhir yang terverifikasi (dipakai hanya sebagai fallback terakhir jika network gagal)
const FALLBACK_WA_VERSION = [2, 3000, 1056715197];
const VERSION_CACHE_TTL_MS = 15 * 60 * 1000; // 15 menit
const FETCH_TIMEOUT_MS = 6000;

let cachedEntry = null; // { version: number[], isLatest: boolean, source: string, fetchedAt: number }
let inflightPromise = null;

/**
 * Membandingkan dua versi tuple [major, minor, revision] -> true jika a >= b
 */
const isVersionAtLeast = (a, b) => {
  if (!Array.isArray(a) || a.length < 3) return false;
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return true;
};

/**
 * Menjalankan fetch versi dengan batas timeout agar tidak menggantung
 */
const fetchWithTimeout = async (fn, timeoutMs = FETCH_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fn({ signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Menghapus cache versi WA Web (dipanggil saat terkena status 405 atau restart manual)
 */
export const invalidateWaVersionCache = () => {
  cachedEntry = null;
};

/**
 * Mengambil versi WhatsApp Web terbaru secara terpusat dengan in-memory cache:
 * 1. Prioritas utama: fetchLatestWaWebVersion() langsung dari https://web.whatsapp.com/sw.js
 * 2. Fallback 1: fetchLatestBaileysVersion() jika lebih baru/setara fallback
 * 3. Fallback 2: FALLBACK_WA_VERSION
 */
export const getLatestWaWebVersion = async (forceRefresh = false) => {
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedEntry &&
    now - cachedEntry.fetchedAt < VERSION_CACHE_TTL_MS
  ) {
    return {
      version: cachedEntry.version,
      isLatest: cachedEntry.isLatest,
      source: `${cachedEntry.source} (cache)`,
    };
  }

  if (inflightPromise && !forceRefresh) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      // 1. Ambil langsung client_revision live dari web.whatsapp.com/sw.js
      try {
        const waWeb = await fetchWithTimeout(fetchLatestWaWebVersion);
        if (
          waWeb?.isLatest &&
          Array.isArray(waWeb.version) &&
          waWeb.version.length === 3
        ) {
          cachedEntry = {
            version: waWeb.version,
            isLatest: true,
            source: "web.whatsapp.com",
            fetchedAt: Date.now(),
          };
          return {
            version: cachedEntry.version,
            isLatest: true,
            source: cachedEntry.source,
          };
        }
        if (waWeb?.error) {
          console.warn(
            "[WA Version] fetchLatestWaWebVersion gagal:",
            waWeb.error?.message || waWeb.error
          );
        }
      } catch (err) {
        console.warn(
          "[WA Version] Timeout/error saat fetch web.whatsapp.com:",
          err?.message || err
        );
      }

      // 2. Fallback ke fetchLatestBaileysVersion(), pastikan tidak turun ke versi yang sudah diblokir
      try {
        const baileysVer = await fetchWithTimeout(fetchLatestBaileysVersion);
        if (
          Array.isArray(baileysVer?.version) &&
          baileysVer.version.length === 3 &&
          isVersionAtLeast(baileysVer.version, FALLBACK_WA_VERSION)
        ) {
          cachedEntry = {
            version: baileysVer.version,
            isLatest: Boolean(baileysVer.isLatest),
            source: "baileys-github",
            fetchedAt: Date.now(),
          };
          return {
            version: cachedEntry.version,
            isLatest: cachedEntry.isLatest,
            source: cachedEntry.source,
          };
        }
      } catch (err) {
        console.warn(
          "[WA Version] Fallback fetchLatestBaileysVersion gagal:",
          err?.message || err
        );
      }

      // 3. Fallback terakhir (versi live terverifikasi)
      cachedEntry = {
        version: FALLBACK_WA_VERSION,
        isLatest: false,
        source: "fallback-static",
        fetchedAt: Date.now(),
      };
      return {
        version: cachedEntry.version,
        isLatest: false,
        source: cachedEntry.source,
      };
    } finally {
      inflightPromise = null;
    }
  })();

  return inflightPromise;
};

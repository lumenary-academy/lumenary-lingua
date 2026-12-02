/**
 * Word packs: in the iOS and Android apps, each course's words are downloaded level by level, as
 * data, from the website (lingua.lumenary.academy), and kept on the device for offline use; the apps
 * do not carry them (scripts/mobile-web.mjs leaves out /vocabulary/<course>/words/), but for the words the
 * lessons teach (/vocabulary/<course>/lessons.json). The website loads the same files directly.
 *
 * A pack is one level of one course: its set files (/vocabulary/<course>/words/<level>-<set>.json), listed
 * with their total size and a SHA-256 of their contents in /vocabulary/packs.json (written at build time
 * by src/app/vocabulary/packs.json/route.ts, and bundled in the apps). A download fetches every file
 * anonymously (no cookie, no identifier), checks the hash, and only then stores the files and the pack's
 * hash: a pack is whole or absent, never half there. When an app update brings a pack with another hash,
 * the stored one shows as out of date, and downloading again replaces it.
 *
 * The logic is pure, with the fetch and the store passed in (tests/word-packs.test.ts uses a fake fetch
 * and a Map); `idbStore` is the store the apps use, in IndexedDB.
 */

export const PACKS_ORIGIN = "https://lingua.lumenary.academy";
export const PACKS_MANIFEST = "/vocabulary/packs.json";

export interface Pack {
  /** "<course>/<level>" */
  id: string;
  course: string;
  level: string;
  /** The set files, as site paths, in order. */
  files: string[];
  /** Their total size in bytes (UTF-8). */
  bytes: number;
  /** SHA-256 (hex) of the files' contents, concatenated in order. */
  hash: string;
}
export interface PackManifest {
  version: 1;
  origin: string;
  packs: Pack[];
}

/** Where the apps keep downloaded packs: a key-value store of strings. */
export interface PackStore {
  get(key: string): Promise<string | undefined>;
  set(entries: [string, string][]): Promise<void>;
  delete(keys: string[]): Promise<void>;
}

export type FetchText = (url: string) => Promise<string>;
export type PackState = "none" | "ready" | "outdated";

const fileKey = (path: string) => `file:${path}`;
const metaKey = (id: string) => `pack:${id}`;

/** Whether a pack is on the device, and whether it is the version the app expects. */
export async function packState(pack: Pack, store: PackStore): Promise<PackState> {
  const meta = await store.get(metaKey(pack.id));
  if (!meta) return "none";
  return (JSON.parse(meta) as { hash: string }).hash === pack.hash ? "ready" : "outdated";
}

export class PackError extends Error {
  constructor(
    readonly reason: "network" | "changed",
    message: string,
  ) {
    super(message);
  }
}

/**
 * Downloads a pack from `origin` and stores it, replacing any older copy. Throws a PackError: "network"
 * when a file cannot be fetched (offline), "changed" when the files are not the ones the app expects (the
 * website has newer words than this version of the app). Nothing is stored unless every file arrived.
 */
export async function downloadPack(pack: Pack, opts: { fetchText: FetchText; store: PackStore; origin?: string; onProgress?: (done: number, total: number) => void }): Promise<void> {
  const { fetchText, store, origin = PACKS_ORIGIN, onProgress } = opts;
  const bodies: string[] = [];
  for (const [i, file] of pack.files.entries()) {
    try {
      bodies.push(await fetchText(origin + file));
    } catch (e) {
      throw new PackError("network", e instanceof Error ? e.message : String(e));
    }
    onProgress?.(i + 1, pack.files.length);
  }
  if (sha256(bodies.join("")) !== pack.hash) throw new PackError("changed", `${pack.id}: the files are not the expected version`);
  await store.set([...pack.files.map((f, i): [string, string] => [fileKey(f), bodies[i]!]), [metaKey(pack.id), JSON.stringify({ hash: pack.hash, bytes: pack.bytes, at: new Date().toISOString() })]]);
}

/** Removes a pack from the device. */
export async function removePack(pack: Pack, store: PackStore): Promise<void> {
  await store.delete([metaKey(pack.id), ...pack.files.map(fileKey)]);
}

/** One file of a downloaded pack, or undefined. */
export async function readPackFile(path: string, store: PackStore): Promise<string | undefined> {
  return store.get(fileKey(path));
}

/** Whether this page runs inside the iOS or Android app. */
export function inApp(): boolean {
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return typeof cap?.isNativePlatform === "function" && cap.isNativePlatform();
}

/** A pack's size for people: 412 kB, 1.3 MB. */
export function packSize(bytes: number, locale: string): string {
  const fmt = (n: number, d: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: d }).format(n);
  return bytes < 1_000_000 ? `${fmt(Math.max(1, Math.round(bytes / 1000)), 0)} kB` : `${fmt(bytes / 1_000_000, 1)} MB`;
}

/**
 * Fetches a pack file anonymously: in the apps through Capacitor's native HTTP when it is there (no
 * cross-origin rules apply to it), otherwise with fetch, without credentials or a referrer.
 */
export const anonymousFetch: FetchText = async (url) => {
  const cap = (globalThis as { Capacitor?: { isPluginAvailable?: (n: string) => boolean; nativePromise?: (p: string, m: string, o: object) => Promise<{ status: number; data: unknown }> } }).Capacitor;
  if (cap?.isPluginAvailable?.("CapacitorHttp") && cap.nativePromise) {
    const r = await cap.nativePromise("CapacitorHttp", "request", { url, method: "GET", responseType: "text", headers: {} });
    if (r.status < 200 || r.status >= 300) throw new Error(`${r.status} ${url}`);
    return typeof r.data === "string" ? r.data : JSON.stringify(r.data);
  }
  const r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
};

/** The apps' store: one IndexedDB object store, "packs", of strings. */
export function idbStore(name = "lumenary-lingua-packs"): PackStore {
  let db: Promise<IDBDatabase> | null = null;
  const open = () =>
    (db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("packs");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  const tx = async <T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> => {
    const d = await open();
    return new Promise((resolve, reject) => {
      const t = d.transaction("packs", mode);
      const req = run(t.objectStore("packs"));
      t.oncomplete = () => resolve(req ? (req.result as T) : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  };
  return {
    get: (key) => tx<string>("readonly", (s) => s.get(key)),
    set: async (entries) => void (await tx("readwrite", (s) => void entries.forEach(([k, v]) => s.put(v, k)))),
    delete: async (keys) => void (await tx("readwrite", (s) => void keys.forEach((k) => s.delete(k)))),
  };
}

/**
 * SHA-256 of a string's UTF-8 bytes, in hex: the pack check, the same on every device (the apps' pages are
 * not always a secure context, where crypto.subtle lives). FIPS 180-4.
 */
export function sha256(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152,
    0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
    0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((bytes.length * 8) / 2 ** 32));
  view.setUint32(padded.length - 4, (bytes.length * 8) >>> 0);
  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const w15 = W[i - 15]!;
      const w2 = W[i - 2]!;
      W[i] = (W[i - 16]! + (rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3)) + W[i - 7]! + (rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10))) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H as unknown as number[];
    for (let i = 0; i < 64; i++) {
      const t1 = (h! + (rotr(e!, 6) ^ rotr(e!, 11) ^ rotr(e!, 25)) + ((e! & f!) ^ (~e! & g!)) + K[i]! + W[i]!) >>> 0;
      const t2 = ((rotr(a!, 2) ^ rotr(a!, 13) ^ rotr(a!, 22)) + ((a! & b!) ^ (a! & c!) ^ (b! & c!))) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d! + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0]! + a!) >>> 0;
    H[1] = (H[1]! + b!) >>> 0;
    H[2] = (H[2]! + c!) >>> 0;
    H[3] = (H[3]! + d!) >>> 0;
    H[4] = (H[4]! + e!) >>> 0;
    H[5] = (H[5]! + f!) >>> 0;
    H[6] = (H[6]! + g!) >>> 0;
    H[7] = (H[7]! + h!) >>> 0;
  }
  return [...H].map((x) => x.toString(16).padStart(8, "0")).join("");
}

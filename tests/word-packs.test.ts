/**
 * Word packs (src/lib/word-packs.ts): the apps carry no set files, only their list and the lessons' words; the list
 * names every level that has more words than its lessons teach, with its files, size and hash, exactly as the site serves
 * them; and a download is checked, stored whole or not at all, read back offline, replaced when the app
 * expects a newer version, and removed.
 */
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { forApps } from "../scripts/mobile-web.mjs";
import { courses } from "@/lib/site";
import { hasPack, packManifest, vocabIndex } from "@/lib/vocab";
import { PackError, downloadPack, packState, readPackFile, removePack, sha256, type Pack, type PackStore } from "@/lib/word-packs";
import { GET as manifestRoute } from "@/app/vocabulary/packs.json/route";
import { GET as setRoute } from "@/app/vocabulary/[course]/words/[file]/route";
import { read } from "./helpers";

describe("the apps", () => {
  it("carry no set files, but the pack list, the lesson words and every page", () => {
    expect(forApps("vocabulary/spanish/words/a1-001.json")).toBe(false);
    expect(forApps("vocabulary/spanish/words/c2-036/index.html")).toBe(false);
    expect(forApps("vocabulary/spanish/words")).toBe(false);
    expect(forApps("vocabulary/spanish/names-places/places-001.json")).toBe(false);
    expect(forApps("vocabulary/packs.json")).toBe(true);
    expect(forApps("vocabulary/spanish/lessons.json")).toBe(true);
    expect(forApps("en/spanish/vocabulary/index.html")).toBe(true);
    expect(forApps("vocabulary")).toBe(true);
  });
  it("say so in the privacy page", () => {
    expect(read("content/pages/privacy/en.mdx")).toMatch(/word packs?[^.]*lingua\.lumenary\.academy[^.]*no identifier/i);
  });
});

describe("the pack list", () => {
  const manifest = packManifest();
  it("lists every level with words that no lesson teaches, with its set files, size and SHA-256", () => {
    const expected = courses.getCourses().flatMap((c) =>
      vocabIndex(c.path)
        .levels.filter(hasPack)
        .map((l) => `${c.path}/${l.id}`),
    );
    expect(manifest.packs.map((p) => p.id).filter((id) => !/\/(places|names)$/.test(id))).toEqual(expected);
    expect(manifest.packs.length).toBeGreaterThan(0);
    for (const p of manifest.packs.filter((x) => !/\/(places|names)$/.test(x.id))) {
      const level = vocabIndex(p.course).levels.find((l) => l.id === p.level)!;
      expect(p.files.length, p.id).toBe(level.sets.length);
      expect(p.hash, p.id).toMatch(/^[0-9a-f]{64}$/);
      expect(p.bytes, p.id).toBeGreaterThan(0);
    }
  });
  it("gives the size and hash of the files exactly as the site serves them", async () => {
    for (const p of manifest.packs.filter((x) => x.id === "spanish/a1" || x.id === "spanish/c2")) {
      const bodies = await Promise.all(p.files.map(async (f) => (await setRoute(new Request("http://x"), { params: Promise.resolve({ course: p.course, file: f.split("/").at(-1)! }) })).text()));
      const all = bodies.join("");
      expect(Buffer.byteLength(all, "utf8"), p.id).toBe(p.bytes);
      expect(createHash("sha256").update(all).digest("hex"), p.id).toBe(p.hash);
    }
  });
  it("is served at /vocabulary/packs.json", async () => {
    expect(await (await manifestRoute()).json()).toEqual(JSON.parse(JSON.stringify(manifest)));
  });
});

describe("a download", () => {
  const files = { "/vocabulary/x/words/a1-001.json": '{"words":["uno"]}', "/vocabulary/x/words/a1-002.json": '{"words":["dós"]}' };
  const pack: Pack = { id: "x/a1", course: "x", level: "a1", files: Object.keys(files), bytes: 0, hash: sha256(Object.values(files).join("")) };
  const memory = (): PackStore & { map: Map<string, string> } => {
    const map = new Map<string, string>();
    return { map, get: async (k) => map.get(k), set: async (e) => void e.forEach(([k, v]) => map.set(k, v)), delete: async (ks) => void ks.forEach((k) => map.delete(k)) };
  };
  const site = (overrides: Record<string, string | Error> = {}) => {
    const seen: string[] = [];
    const fetchText = async (url: string) => {
      seen.push(url);
      const path = url.replace("https://lingua.lumenary.academy", "");
      const v = path in overrides ? overrides[path] : files[path as keyof typeof files];
      if (v === undefined || v instanceof Error) throw v ?? new Error(`404 ${url}`);
      return v;
    };
    return { fetchText, seen };
  };

  it("hashes like everyone else (SHA-256)", () => {
    for (const s of ["", "abc", "é漢字🙂", "x".repeat(1000)]) expect(sha256(s)).toBe(createHash("sha256").update(s).digest("hex"));
  });
  it("fetches every file from the website, checks it, keeps it, and reads it back offline", async () => {
    const store = memory();
    const { fetchText, seen } = site();
    const progress: number[] = [];
    expect(await packState(pack, store)).toBe("none");
    await downloadPack(pack, { fetchText, store, onProgress: (d) => progress.push(d) });
    expect(seen).toEqual(pack.files.map((f) => `https://lingua.lumenary.academy${f}`));
    expect(progress).toEqual([1, 2]);
    expect(await packState(pack, store)).toBe("ready");
    expect(await readPackFile(pack.files[1]!, store)).toBe('{"words":["dós"]}');
  });
  it("stores nothing when a file cannot be fetched (offline), and says so", async () => {
    const store = memory();
    const { fetchText } = site({ [pack.files[1]!]: new Error("offline") });
    await expect(downloadPack(pack, { fetchText, store })).rejects.toMatchObject({ reason: "network" });
    expect(store.map.size).toBe(0);
    expect(await packState(pack, store)).toBe("none");
  });
  it("stores nothing when the website has other words than this app expects", async () => {
    const store = memory();
    const { fetchText } = site({ [pack.files[0]!]: '{"words":["otro"]}' });
    const err = await downloadPack(pack, { fetchText, store }).catch((e) => e);
    expect(err).toBeInstanceOf(PackError);
    expect(err.reason).toBe("changed");
    expect(store.map.size).toBe(0);
  });
  it("shows an older copy as out of date, replaces it, and removes it", async () => {
    const store = memory();
    await downloadPack(pack, { fetchText: site().fetchText, store });
    const newer: Pack = { ...pack, hash: sha256('{"words":["un"]}{"words":["dos"]}') };
    expect(await packState(newer, store)).toBe("outdated");
    const files2 = { [pack.files[0]!]: '{"words":["un"]}', [pack.files[1]!]: '{"words":["dos"]}' };
    await downloadPack(newer, { fetchText: site(files2).fetchText, store });
    expect(await packState(newer, store)).toBe("ready");
    expect(await readPackFile(pack.files[0]!, store)).toBe('{"words":["un"]}');
    await removePack(newer, store);
    expect(await packState(newer, store)).toBe("none");
    expect(store.map.size).toBe(0);
  });
});

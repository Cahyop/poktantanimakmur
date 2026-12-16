import { beforeEach, describe, expect, it, vi } from "vitest";
import { dataAwal } from "@/lib/ledger";
import { CloudLedgerRepository } from "@/lib/cloud-ledger-repository";
import { LocalStorageLedgerRepository } from "@/lib/ledger-repository";

const database = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: database.maybeSingle }) }),
      upsert: database.upsert,
    }),
  },
}));

describe("CloudLedgerRepository", () => {
  const userId = "00000000-0000-4000-8000-000000000001";
  const local = new LocalStorageLedgerRepository();
  const repository = new CloudLedgerRepository(userId, local);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    database.maybeSingle.mockResolvedValue({ data: null, error: null });
    database.upsert.mockResolvedValue({ error: null });
  });

  it("imports existing LocalStorage data without changing the original value", async () => {
    const existing = dataAwal();
    existing.periode[0]!.laporan.push({ id: "laporan-lama", nama: "Combi Sawah", kategori: [] });
    await local.save(existing);
    const originalRaw = localStorage.getItem("combiledger:v1");

    await expect(repository.load()).resolves.toEqual(existing);

    expect(localStorage.getItem("combiledger:v1")).toBe(originalRaw);
    expect(database.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: userId, data: existing }),
      { onConflict: "user_id" },
    );
  });

  it("uses cloud data on later devices and leaves pre-migration LocalStorage untouched", async () => {
    const localData = dataAwal();
    const cloudData = dataAwal();
    cloudData.periode[0]!.laporan.push({ id: "laporan-online", nama: "Combi Online", kategori: [] });
    await local.save(localData);
    const originalRaw = localStorage.getItem("combiledger:v1");
    database.maybeSingle.mockResolvedValue({ data: { data: cloudData }, error: null });

    await expect(repository.load()).resolves.toEqual(cloudData);

    expect(localStorage.getItem("combiledger:v1")).toBe(originalRaw);
    expect(database.upsert).not.toHaveBeenCalled();
  });

  it("saves dashboard opening balances in the user-scoped cloud record", async () => {
    const changed = dataAwal();
    changed.saldoAwal = { operasional: 250_000, perawatan: 50_000 };

    await repository.save(changed);

    expect(database.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: userId, data: changed }),
      { onConflict: "user_id" },
    );
  });

  it("keeps a user-scoped cache before saving changes online", async () => {
    const changed = dataAwal();
    database.upsert.mockResolvedValue({ error: new Error("offline") });

    await expect(repository.save(changed)).rejects.toThrow("offline");

    expect(JSON.parse(localStorage.getItem(`combiledger:cloud-cache:v1:${userId}`)!)).toEqual(changed);
  });
});

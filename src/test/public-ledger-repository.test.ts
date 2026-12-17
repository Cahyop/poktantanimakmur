import { beforeEach, describe, expect, it, vi } from "vitest";
import { dataAwal } from "@/lib/ledger";
import { adaVersiBaru, PublicLedgerRepository } from "@/lib/public-ledger-repository";

const database = vi.hoisted(() => ({
  maybeSingle: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: database.from },
}));

describe("PublicLedgerRepository", () => {
  const repository = new PublicLedgerRepository();

  beforeEach(() => {
    vi.clearAllMocks();
    database.from.mockReturnValue({ select: database.select });
    database.select.mockReturnValue({ eq: database.eq });
    database.eq.mockReturnValue({ maybeSingle: database.maybeSingle });
    database.maybeSingle.mockResolvedValue({ data: null, error: null });
  });

  it("loads the public snapshot without requiring a signed-in user", async () => {
    const ledger = dataAwal();
    database.maybeSingle.mockResolvedValue({ data: { data: ledger }, error: null });

    await expect(repository.load()).resolves.toMatchObject({ periode: ledger.periode });
    expect(database.from).toHaveBeenCalledWith("public_ledger");
    expect(database.select).toHaveBeenCalledWith("data, updated_at");
    expect(database.eq).toHaveBeenCalledWith("id", 1);
  });

  it("returns no ledger when no public snapshot has been published", async () => {
    await expect(repository.load()).resolves.toBeNull();
  });

  it("reports new data only when the snapshot changed after it was loaded", async () => {
    database.maybeSingle.mockResolvedValue({
      data: { data: dataAwal(), updated_at: "2026-12-17T04:00:00+00:00" },
      error: null,
    });
    await repository.load();
    database.maybeSingle.mockResolvedValue({ data: { updated_at: "2026-12-17T04:00:00+00:00" }, error: null });
    await expect(repository.adaDataBaru()).resolves.toBe(false);

    database.maybeSingle.mockResolvedValue({ data: { updated_at: "2026-12-17T05:30:00+00:00" }, error: null });
    await expect(repository.adaDataBaru()).resolves.toBe(true);
  });

  it("does not report new data when nothing has been published", () => {
    expect(adaVersiBaru(null, null)).toBe(false);
    expect(adaVersiBaru("2026-12-17T04:00:00+00:00", null)).toBe(false);
  });

  it("rejects writes from the public repository", async () => {
    await expect(repository.save(dataAwal())).rejects.toThrow("hanya-baca");
  });
});

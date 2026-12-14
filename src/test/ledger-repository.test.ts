import { beforeEach, describe, expect, it } from "vitest";
import { dataAwal } from "@/lib/ledger";
import { LocalStorageLedgerRepository } from "@/lib/ledger-repository";

describe("LocalStorageLedgerRepository", () => {
  const repository = new LocalStorageLedgerRepository();

  beforeEach(() => {
    localStorage.clear();
  });

  it("returns null when no ledger has been saved", async () => {
    await expect(repository.load()).resolves.toBeNull();
  });

  it("keeps the existing storage key and round-trips the ledger", async () => {
    const data = dataAwal();

    await repository.save(data);

    expect(localStorage.getItem("combiledger:v1")).not.toBeNull();
    await expect(repository.load()).resolves.toEqual(data);
  });

  it("surfaces invalid saved JSON instead of replacing it with empty data", async () => {
    localStorage.setItem("combiledger:v1", "{invalid");

    await expect(repository.load()).rejects.toThrow();
    expect(localStorage.getItem("combiledger:v1")).toBe("{invalid");
  });
});

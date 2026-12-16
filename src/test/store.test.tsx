import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dataAwal, type LedgerData } from "@/lib/ledger";
import type { LedgerRepository } from "@/lib/ledger-repository";
import { LedgerProvider, useLedger } from "@/lib/store";

const authState = vi.hoisted(() => ({
  user: { id: "admin-user", app_metadata: { role: "admin" } },
  loading: false,
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => authState }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

function StoreProbe() {
  const { data, updateKonsolidasi, updateSaldoAwal } = useLedger();
  return (
    <>
      <output data-testid="opening-balances">
        {data.saldoAwal?.operasional ?? 0}:{data.saldoAwal?.perawatan ?? 0}
      </output>
      <button onClick={() => updateSaldoAwal({ operasional: 123_000, perawatan: 45_000 })}>
        Update balances
      </button>
      <button onClick={() => updateKonsolidasi((k) => ({
        ...k,
        pemasukanLainnya: [{ id: "income", tanggal: "2026-03-10", keterangan: "Iuran", nominal: 20_000 }],
      }))}>
        Add other income
      </button>
    </>
  );
}

describe("LedgerProvider opening balances", () => {
  afterEach(() => cleanup());

  it("persists dashboard opening balances through the configured repository", async () => {
    const saved: LedgerData[] = [];
    const repository: LedgerRepository = {
      load: async () => dataAwal(),
      save: async (data) => { saved.push(data); },
    };

    render(
      <LedgerProvider repository={repository}>
        <StoreProbe />
      </LedgerProvider>,
    );

    await waitFor(() => expect(screen.getByTestId("opening-balances")).toHaveTextContent("0:0"));
    fireEvent.click(screen.getByRole("button", { name: "Update balances" }));

    await waitFor(() => {
      expect(screen.getByTestId("opening-balances")).toHaveTextContent("123000:45000");
      expect(saved.at(-1)?.saldoAwal).toEqual({ operasional: 123_000, perawatan: 45_000 });
    });

    fireEvent.click(screen.getByRole("button", { name: "Add other income" }));
    await waitFor(() => {
      expect(saved.at(-1)?.konsolidasi.pemasukanLainnya).toEqual([
        { id: "income", tanggal: "2026-03-10", keterangan: "Iuran", nominal: 20_000 },
      ]);
      expect(saved.at(-1)?.konsolidasi.kartu[0]?.pemasukanLainnya).toEqual(
        saved.at(-1)?.konsolidasi.pemasukanLainnya,
      );
    });
  });
});

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TxTable } from "@/components/common";

const access = vi.hoisted(() => ({ canEdit: false }));

vi.mock("@/lib/store", () => ({
  useLedger: () => ({ canEdit: access.canEdit }),
}));

describe("public transaction view", () => {
  beforeEach(() => {
    access.canEdit = false;
  });

  afterEach(() => cleanup());

  it("shows transactions without editing actions to the public", () => {
    render(
      <TxTable
        title="Pemasukan"
        items={[{ id: "tx-1", tanggal: "2026-12-01", keterangan: "Hasil Combi", nominal: 250000 }]}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Hasil Combi")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tambah" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Hasil Combi" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hapus Hasil Combi" })).not.toBeInTheDocument();
  });

  it("keeps transaction editing actions available to an administrator", () => {
    access.canEdit = true;

    render(<TxTable title="Pemasukan" items={[]} onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Tambah" })).toBeInTheDocument();
  });
});

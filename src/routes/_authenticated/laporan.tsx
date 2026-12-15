import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/laporan")({
  beforeLoad: () => {
    throw redirect({ to: "/periode" });
  },
});

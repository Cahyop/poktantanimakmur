import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/laporan")({
  beforeLoad: () => {
    throw redirect({ to: "/periode" });
  },
});

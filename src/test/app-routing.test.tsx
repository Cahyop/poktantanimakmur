import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("keeps portal, financial pages, auth, and password reset routes reachable", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    expect(router.matchRoutes("/").map((match) => match.routeId)).toContain("/_authenticated/");
    for (const path of ["combi", "laporan", "periode", "konsolidasi", "export", "profil", "pengumuman", "kontak"]) {
      expect(router.matchRoutes(`/${path}`).at(-1)?.routeId).toBe(`/_authenticated/${path}`);
    }
    expect(router.matchRoutes("/auth").at(-1)?.routeId).toBe("/auth");
    expect(router.matchRoutes("/reset-password").at(-1)?.routeId).toBe("/reset-password");
  });
});

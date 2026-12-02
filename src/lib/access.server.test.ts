import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const { flagSelect, adminFrom } = vi.hoisted(() => {
  const flagSelect = vi.fn();
  return { flagSelect, adminFrom: vi.fn(() => ({ select: flagSelect })) };
});

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: adminFrom },
}));

import { getAccessSnapshot } from "./access.server";

function learnerClient() {
  const from = vi.fn((table: string) => {
    const data = table === "subscriptions"
      ? [{ plan: "premium", expires_at: null }]
      : table === "features"
        ? [{ id: "premium_analytics", name: "Analytics", description: "", status: "active" }]
        : [];
    const builder = {
      select: () => builder,
      eq: () => builder,
      neq: () => builder,
      order: () => builder,
      limit: () => builder,
      maybeSingle: () => Promise.resolve({ data: data[0] ?? null }),
      then: (resolve: (value: { data: typeof data }) => unknown) =>
        Promise.resolve({ data }).then(resolve),
    };
    return builder;
  });
  return { from, client: { from } as unknown as SupabaseClient<Database> };
}

describe("private feature-switch evaluation", () => {
  it("enforces a disabled switch without reading flags as the learner", async () => {
    flagSelect.mockResolvedValue({ data: [{ feature: "premium_analytics", enabled: false }], error: null });
    const { from, client } = learnerClient();
    const access = await getAccessSnapshot(client, "learner");
    expect(access.premium).toBe(true);
    expect(access.features[0]?.enabled).toBe(false);
    expect(from).not.toHaveBeenCalledWith("feature_flags");
    expect(adminFrom).toHaveBeenCalledWith("feature_flags");
  });

  it("fails closed when internal switches cannot be read", async () => {
    flagSelect.mockResolvedValue({ data: null, error: { message: "Unavailable" } });
    await expect(getAccessSnapshot(learnerClient().client, "learner"))
      .rejects.toThrow("Could not check feature availability.");
  });
});
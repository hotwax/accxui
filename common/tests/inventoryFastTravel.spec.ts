import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("builds count and transfer links to the Inventory deployment", async () => {
  vi.stubEnv("VITE_INVENTORY_URL", "");
  const { buildAppUrl } = await import("../utils/fastTravelRegistry");
  expect(buildAppUrl("inventory", "/assigned")).toBe("https://inventory.hotwax.io/assigned");
  expect(buildAppUrl("inventory", "/transfers/orders")).toBe("https://inventory.hotwax.io/transfers/orders");
});

it("keeps deep links on the configured Inventory deployment", async () => {
  vi.stubEnv("VITE_INVENTORY_URL", "https://inventory-uat.hotwax.io/");
  const { buildAppUrl } = await import("../utils/fastTravelRegistry");
  expect(buildAppUrl("inventory", "/assigned")).toBe("https://inventory-uat.hotwax.io/assigned");
});

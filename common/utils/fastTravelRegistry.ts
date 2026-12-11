import {
  appsOutline,
  shuffleOutline,
  bagCheckOutline,
  businessOutline,
  fileTrayFullOutline,
  pricetagsOutline,
  swapHorizontalOutline,
  timerOutline,
  clipboardOutline
} from "ionicons/icons";

/**
 * Fast Travel app registry.
 *
 * The single source of truth for the HotWax app suite — used both by the Fast Travel command
 * palette (Cmd/Ctrl+K launcher) and by any feature that deep-links into another app (e.g. the
 * Inventory history rows linking a movement to its owning order / transfer / cycle count).
 *
 * App metadata and production URLs are static so each app that imports AccxUI gets the same suite
 * targets without duplicating sibling app URLs in every app's env file. Env values are still honored
 * as optional deployment/local overrides.
 */

export interface FastTravelApp {
  id: string;
  name: string;          // English label; translated at render time
  description: string;
  icon: string;
  color: string;         // Ionic colour name
  baseUrl: string;       // "" when unconfigured for this deployment
}

// Palette order: the admin apps that mount Fast Travel first, then deep-link-only targets.
// preorder / transfers / cycle-count stay registered because order-routing's inventory-history
// deep links call buildAppUrl() with those ids; no app in
// this suite mounts the palette for them.
const APPS: FastTravelApp[] = [
  { id: "launchpad", name: "Launchpad", description: "All apps & switch instance", icon: appsOutline, color: "dark", baseUrl: "https://launchpad.hotwax.io" },
  { id: "order-manager", name: "Order Manager", description: "Orders, returns & fulfillment", icon: bagCheckOutline, color: "primary", baseUrl: "https://order-manager.hotwax.io" },
  { id: "order-routing", name: "Order Routing", description: "Brokering & sourcing rules", icon: shuffleOutline, color: "warning", baseUrl: "https://order-routing.hotwax.io" },
  { id: "job-manager", name: "Job Manager", description: "Schedule & monitor jobs", icon: timerOutline, color: "danger", baseUrl: "https://job-manager.hotwax.io" },
  { id: "company", name: "Company", description: "Product stores, facilities & setup", icon: businessOutline, color: "medium", baseUrl: "https://company.hotwax.io" },
  { id: "products", name: "Products", description: "Catalog & product data", icon: pricetagsOutline, color: "tertiary", baseUrl: "https://products.hotwax.io" },
  { id: "preorder", name: "PreOrder", description: "Purchase orders & inbound", icon: fileTrayFullOutline, color: "secondary", baseUrl: "https://preorder.hotwax.io" },
  { id: "transfers", name: "Transfers", description: "Transfer orders between facilities", icon: swapHorizontalOutline, color: "tertiary", baseUrl: "https://transfers.hotwax.io" },
  { id: "cycle-count", name: "Cycle Count", description: "Counts & inventory variance", icon: clipboardOutline, color: "success", baseUrl: "https://inventorycount.hotwax.io" }
];

export function getFastTravelApps(): FastTravelApp[] {
  return APPS;
}

export function getFastTravelApp(appId: string): FastTravelApp | undefined {
  return APPS.find((app) => app.id === appId);
}

/**
 * Build a fully-qualified URL into a registered app, or null when that app has no configured base
 * URL for this deployment. `path` is the in-app route; `query` becomes a query string.
 */
export function buildAppUrl(
  appId: string,
  path = "",
  query?: Record<string, string | number | undefined | null>
): string | null {
  const app = getFastTravelApp(appId);
  if (!app || !app.baseUrl) return null;

  let url = app.baseUrl;
  if (path) url += path.startsWith("/") ? path : `/${path}`;

  if (query) {
    const qs = Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join("&");
    if (qs) url += (url.includes("?") ? "&" : "?") + qs;
  }

  return url;
}

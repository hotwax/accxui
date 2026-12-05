import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pageAll } from "../core/workerRemoteApi";
import { createSyncHarness } from "../db/sync/pollingWorkerHarness";
import { clearSyncRegistry, registerSyncDomain } from "../db/sync/syncRegistry";
import type { SyncContext } from "../db/types";

vi.mock("comlink", () => ({ expose: () => {} }));
vi.mock("../db/storage/dbClient", () => ({ dbClient: () => ({ ready: () => Promise.resolve(), syncedThisLogin: () => Promise.resolve(true) }) }));
vi.mock("../db/sync/channels", () => ({ DB_SYNC_CHANNEL: "test", subscribeToken: () => {} }));

const START = { omsInstance: "test", maargUrl: "https://test/", token: "test", domains: [] };
const flush = async () => { for(let i = 0; i < 30; i++) {await Promise.resolve();} };
const response = (rows: any[]) => ({ ok: true, json: () => Promise.resolve({ orders: rows }) });
const fetchMock = vi.fn();
let harness: ReturnType<typeof createSyncHarness>;
let posted: any[];

beforeEach(() => {
  vi.useFakeTimers();
  clearSyncRegistry();
  fetchMock.mockReset();
  posted = [];
  vi.stubGlobal("self", { postMessage: (data: any) => posted.push(data) });
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal("fetch", fetchMock);
  harness = createSyncHarness(() => ({} as any));
});
afterEach(() => { harness.stop(); clearSyncRegistry(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const register = (name: string, sync: (ctx: SyncContext) => Promise<number>) => registerSyncDomain({ name, label: name, syncClass: "A", sync, intervalMs: 15_000 });

const pendingFetch = (_url: string, options: { signal?: AbortSignal }) => new Promise((_resolve, reject) => {
  options.signal?.addEventListener("abort", () => reject(new DOMException("cancelled", "AbortError")), { once: true });
});

describe("view cancellation", () => {
  it("aborts an in-flight page and does not request the rest of an obsolete pagination walk or commit a partial snapshot", async () => {
    let committed = false;
    fetchMock.mockResolvedValueOnce(response([{ id: "1" }])).mockImplementation(pendingFetch);
    register("orders", async (ctx) => {
      await pageAll({ ctx, url: "oms/orders", collectionKey: "orders", batchSize: 1, keyOf: (row) => row.id, requireComplete: true });
      committed = true;

      return 1;
    });
    await harness.start(START);
    harness.setDomains([{ name: "orders", args: { facilityId: "F1" } }]);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const signal = fetchMock.mock.calls[1][1].signal;
    harness.setDomains([]);
    await flush();
    expect(signal?.aborted ?? false).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(committed).toBe(false);
    expect(posted.some((message) => message.domain === "orders" && ["sync-end", "sync-error", "auth-error"].includes(message.type))).toBe(false);
  });

  it("skips old domains already chosen by a running scheduled pass", async () => {
    let release!: () => void;
    const a = vi.fn(() => Promise.resolve(1));
    const b = vi.fn(() => Promise.resolve(1));
    const c = vi.fn(() => Promise.resolve(1));
    register("a", a); register("b", b); register("c", c);
    await harness.start(START);
    harness.setDomains([{ name: "a" }, { name: "b" }]);
    await harness.syncNow();
    a.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve(1); }));
    b.mockClear();
    const running = harness.syncNow();
    await flush();
    harness.setDomains([{ name: "c" }]);
    release();
    await running;
    await harness.syncNow();
    expect(b).not.toHaveBeenCalled();
    expect(c).toHaveBeenCalled();
  });

  it("keeps an unchanged activation alive", async () => {
    let signal!: AbortSignal;
    let release!: () => void;
    register("orders", (ctx) => {
      signal = ctx.signal!;

      return new Promise((resolve) => { release = () => resolve(1); });
    });
    await harness.start(START);
    harness.setDomains([{ name: "orders", args: { facilityId: "F1" } }]);
    await flush();
    harness.setDomains([{ name: "orders", args: { facilityId: "F1" } }]);
    expect(signal?.aborted ?? false).toBe(false);
    release();
    await harness.syncNow();
    expect(posted.some((message) => message.type === "sync-end" && message.domain === "orders")).toBe(true);
  });

  it("starts a fresh pass on immediate re-entry without inheriting a cancelled pass's clock", async () => {
    let release!: () => void;
    const sync = vi.fn(() => Promise.resolve(1));
    sync.mockImplementationOnce(() => new Promise((resolve) => { release = () => resolve(1); }));
    register("orders", sync);
    await harness.start(START);
    harness.setDomains([{ name: "orders" }]);
    await flush();
    harness.setDomains([]);
    harness.setDomains([{ name: "orders" }]);
    release();
    await harness.syncNow();
    expect(sync).toHaveBeenCalledTimes(2);
    expect(posted.filter((message) => message.type === "sync-end" && message.domain === "orders")).toHaveLength(1);
  });

  it("aborts startup work on stop and does not restart the timer afterwards", async () => {
    fetchMock.mockImplementation(pendingFetch);
    register("orders", async (ctx) => {
      await pageAll({ ctx, url: "oms/orders", collectionKey: "orders" });

      return 0;
    });
    const starting = harness.start({ ...START, domains: [{ name: "orders" }] });
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    harness.stop();
    await starting;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

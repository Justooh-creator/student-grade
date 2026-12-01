import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn(), from: vi.fn(), vapid: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, from: mocks.from, auth: { getSession: mocks.getSession } } }));
vi.mock("@/lib/push.functions", () => ({ getVapidPublicKey: mocks.vapid }));
import { autoSubscribeNotifications, getDeviceNotificationState, releaseDeviceNotifications } from "./pushNotifications";

describe("shared-device phone alerts", () => {
  const endpoint = "https://push.example.test/shared-device";
  const unsubscribe = vi.fn();
  const sub = { endpoint, unsubscribe, toJSON: () => ({ endpoint, keys: { p256dh: "device-public-key", auth: "device-auth-key" } }) };
  const subscription = vi.fn();
  const values = new Map<string, string>();
  beforeEach(() => {
    vi.clearAllMocks();
    values.clear();
    mocks.vapid.mockResolvedValue({ publicKey: "AQID" });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "teacher-b" } } } });
    subscription.mockResolvedValue(sub);
    unsubscribe.mockResolvedValue(true);
    vi.stubGlobal("Notification", { permission: "granted", requestPermission: vi.fn() });
    vi.stubGlobal("window", { Notification: {}, PushManager: {}, dispatchEvent: vi.fn() });
    vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => ({ pushManager: { getSubscription: subscription } }) } });
    vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key) ?? null, removeItem: (key: string) => values.delete(key) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("hands the existing device keys to the authenticated claim instead of an owner-supplied upsert", async () => {
    await autoSubscribeNotifications({ userId: "teacher-b", schoolId: "caller-supplied-school" });
    expect(mocks.rpc).toHaveBeenCalledWith("register_device_push", { _endpoint: endpoint, _p256dh: "device-public-key", _auth: "device-auth-key" });
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("does not register a stale account after session switching", async () => {
    await autoSubscribeNotifications({ userId: "teacher-a" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("honours explicit notification OFF", async () => {
    values.set("edureport-push-opt-out", "1");
    await autoSubscribeNotifications({ userId: "teacher-b" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("reports OFF when the browser endpoint is not registered to the signed-in teacher", async () => {
    const chain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue({ data: [], error: null }) };
    mocks.from.mockReturnValue(chain);
    expect(await getDeviceNotificationState("teacher-b")).toBe("off");
    expect(chain.eq).toHaveBeenCalledWith("user_id", "teacher-b");
    expect(chain.eq).toHaveBeenCalledWith("endpoint", endpoint);
    chain.limit.mockResolvedValue({ data: [{ id: "own-device" }], error: null });
    expect(await getDeviceNotificationState("teacher-b")).toBe("granted");
  });
  it("detaches only this browser on sign-out without turning off future default opt-in", async () => {
    const chain = { delete: vi.fn().mockReturnThis(), eq: vi.fn() };
    chain.eq.mockReturnValueOnce(chain).mockResolvedValueOnce({ error: null });
    mocks.from.mockReturnValue(chain);
    await releaseDeviceNotifications("teacher-b");
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(chain.eq).toHaveBeenCalledWith("user_id", "teacher-b");
    expect(chain.eq).toHaveBeenCalledWith("endpoint", endpoint);
    expect(values.has("edureport-push-opt-out")).toBe(false);
  });
});
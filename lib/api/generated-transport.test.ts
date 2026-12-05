import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InternalAxiosRequestConfig } from "axios";
import { axiosBaseInstance } from "@/src/lib/api/axios";
import {
  authControllerLogin,
  ordersControllerCheckout,
  productsControllerListProducts,
} from "./generated/endpoints/orderITYouthAdminAPI";

const originalBaseUrl = axiosBaseInstance.defaults.baseURL;
const originalAdapter = axiosBaseInstance.defaults.adapter;
const adapter = vi.fn();

beforeEach(() => {
  adapter.mockReset();
  localStorage.clear();
  axiosBaseInstance.defaults.adapter = adapter;
});

afterEach(() => {
  axiosBaseInstance.defaults.baseURL = originalBaseUrl;
  axiosBaseInstance.defaults.adapter = originalAdapter;
});

function respond(data: unknown) {
  adapter.mockImplementation(async (config: InternalAxiosRequestConfig) => ({
    data, status: 200, statusText: "OK", headers: {}, config,
  }));
}

function expectRequest(path: string, method: string, body?: unknown) {
  expect(adapter).toHaveBeenCalledTimes(1);
  const config = adapter.mock.calls[0][0] as InternalAxiosRequestConfig;
  expect(axiosBaseInstance.getUri(config)).toBe(`https://api.example.invalid/api${path}`);
  expect(config.method).toBe(method);
  if (body) expect(JSON.parse(config.data)).toEqual(body);
  return config;
}

describe.each(["https://api.example.invalid", "https://api.example.invalid/api"])(
  "generated SDK with API base %s",
  (baseURL) => {
    beforeEach(() => { axiosBaseInstance.defaults.baseURL = baseURL; });

    it("posts the original login payload to the runtime API", async () => {
      const credentials = { email: "admin@example.invalid", password: "preview-only" };
      const session = { access_token: "preview-session", user: { role: "ADMIN" } };
      respond(session);
      expect(await authControllerLogin(credentials)).toEqual(session);
      expectRequest("/auth/login", "post", credentials);
    });

    it("returns catalog data directly and preserves cancellation", async () => {
      const signal = new AbortController().signal;
      respond([]);
      expect(await productsControllerListProducts(signal)).toEqual([]);
      expect(expectRequest("/products", "get").signal).toBe(signal);
    });

    it("preserves checkout idempotency and the server order total", async () => {
      const payload = {
        idem_scope: "quick_order", idem_key: "checkout-attempt-1",
        items: [{ variant_id: "variant-1", quantity: 2, price_version: 3 }],
      };
      const order = { code: "PREVIEW-001", grand_total_vnd: 50000 };
      respond(order);
      expect(await ordersControllerCheckout(payload)).toEqual(order);
      expectRequest("/orders/checkout", "post", payload);
    });
  },
);

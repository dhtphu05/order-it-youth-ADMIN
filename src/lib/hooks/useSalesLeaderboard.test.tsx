import { act, renderHook, waitFor } from "@testing-library/react";
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { AxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSalesLeaderboard } from "./useSalesLeaderboard";
import { leaderboardFixture } from "@/components/leaderboard/fixtures";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api/custom-instance", () => ({ customInstance: request }));
const clients: QueryClient[] = [];
function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: 3, retryDelay: 1, gcTime: 60_000 } },
  });
  clients.push(client);
  return function Provider({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}
beforeEach(() => {
  request.mockReset();
});
afterEach(() => {
  clients.splice(0).forEach((client) => client.clear());
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("sales leaderboard requests", () => {
  it("separates campaign and team caches without sending client view as an authorization parameter", async () => {
    request.mockResolvedValueOnce(leaderboardFixture).mockResolvedValueOnce({
      ...leaderboardFixture,
      scope: { kind: "team", teamId: leaderboardFixture.teams[0].id },
      summary: { ...leaderboardFixture.summary, revenueVnd: 200000 },
    });
    const { result, rerender } = renderHook(
      ({ view }) => useSalesLeaderboard({ view }),
      {
        initialProps: { view: "campaign" as "campaign" | "team" },
        wrapper: wrapper(),
      },
    );
    await waitFor(() =>
      expect(result.current.data?.summary.revenueVnd).toBe(350000),
    );
    rerender({ view: "team" });
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data?.scope.kind).toBe("team"));
    expect(result.current.data?.summary.revenueVnd).toBe(200000);
    expect(request).toHaveBeenCalledTimes(2);
    for (const [config] of request.mock.calls)
      expect(config.params).toEqual({ includeDemo: true });
  });
  it("defaults to include DEMO, passes cancellation and bounds requests to 15 seconds", async () => {
    request.mockResolvedValue(leaderboardFixture);
    const { result } = renderHook(() => useSalesLeaderboard(), {
      wrapper: wrapper(),
    });
    await waitFor(() =>
      expect(result.current.data).toEqual(leaderboardFixture),
    );
    expect(request).toHaveBeenCalledWith({
      url: "/api/leaderboard/sales",
      method: "GET",
      params: { includeDemo: true },
      signal: expect.any(AbortSignal),
      timeout: 15000,
    });
  });

  it("uses separate queries for time, team and DEMO scope instead of showing another scope totals", async () => {
    request.mockImplementation(async (config: AxiosRequestConfig) => ({
      ...leaderboardFixture,
      summary: {
        ...leaderboardFixture.summary,
        revenueVnd: config.params.teamId ? 200000 : 350000,
      },
    }));
    const { result, rerender } = renderHook(
      ({ params }) => useSalesLeaderboard(params),
      {
        initialProps: {
          params: {
            includeDemo: true,
            teamId: undefined as string | undefined,
            from: undefined as string | undefined,
            to: undefined as string | undefined,
          },
        },
        wrapper: wrapper(),
      },
    );
    await waitFor(() =>
      expect(result.current.data?.summary.revenueVnd).toBe(350000),
    );
    const params = {
      includeDemo: false,
      teamId: leaderboardFixture.teams[0].id,
      from: "2026-11-28T17:00:00.000Z",
      to: "2026-12-05T16:59:59.999Z",
    };
    rerender({ params });
    await waitFor(() =>
      expect(result.current.data?.summary.revenueVnd).toBe(200000),
    );
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ params }),
    );
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not retry hidden failures and recovers on an explicit refresh", async () => {
    request.mockRejectedValue(new Error("Unavailable"));
    const { result } = renderHook(() => useSalesLeaderboard(), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
      onlineManager.setOnline(false);
      onlineManager.setOnline(true);
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(request).toHaveBeenCalledTimes(1);
    request.mockResolvedValue(leaderboardFixture);
    await act(async () => {
      await result.current.refetch();
    });
    await waitFor(() =>
      expect(result.current.data).toEqual(leaderboardFixture),
    );
    expect(result.current.isError).toBe(false);
  });

  it("refreshes stale cached totals when returning to the page after 30 seconds", async () => {
    const time = vi.spyOn(Date, "now").mockReturnValue(1_796_457_600_000);
    request.mockResolvedValue(leaderboardFixture);
    const Provider = wrapper();
    const first = renderHook(() => useSalesLeaderboard(), {
      wrapper: Provider,
    });
    await waitFor(() =>
      expect(first.result.current.data).toEqual(leaderboardFixture),
    );
    first.unmount();
    time.mockReturnValue(1_796_457_610_000);
    const fresh = renderHook(() => useSalesLeaderboard(), {
      wrapper: Provider,
    });
    expect(fresh.result.current.data).toEqual(leaderboardFixture);
    expect(request).toHaveBeenCalledTimes(1);
    fresh.unmount();
    time.mockReturnValue(1_796_457_631_000);
    request.mockResolvedValue({
      ...leaderboardFixture,
      summary: { ...leaderboardFixture.summary, revenueVnd: 400000 },
    });
    const returned = renderHook(() => useSalesLeaderboard(), {
      wrapper: Provider,
    });
    await waitFor(() =>
      expect(returned.result.current.data?.summary.revenueVnd).toBe(400000),
    );
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not keep global totals visible while fetching a different team scope", async () => {
    request.mockResolvedValueOnce(leaderboardFixture);
    let finish: (data: typeof leaderboardFixture) => void = () => {};
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { result, rerender } = renderHook(
      ({ teamId }) => useSalesLeaderboard({ teamId }),
      {
        initialProps: { teamId: undefined as string | undefined },
        wrapper: wrapper(),
      },
    );
    await waitFor(() =>
      expect(result.current.data?.summary.revenueVnd).toBe(350000),
    );
    rerender({ teamId: leaderboardFixture.teams[0].id });
    expect(result.current.isLoading).toBe(true);
    expect(result.current.data).toBeUndefined();
    await act(async () => {
      finish({
        ...leaderboardFixture,
        summary: { ...leaderboardFixture.summary, revenueVnd: 200000 },
      });
    });
    await waitFor(() =>
      expect(result.current.data?.summary.revenueVnd).toBe(200000),
    );
  });

  it("leaves loading with an actionable error when a request times out", async () => {
    vi.useFakeTimers();
    request.mockImplementation(
      (config: AxiosRequestConfig) =>
        new Promise((_resolve, reject) => {
          setTimeout(
            () =>
              reject(
                Object.assign(new Error("Timeout"), { code: "ECONNABORTED" }),
              ),
            config.timeout,
          );
        }),
    );
    const { result } = renderHook(() => useSalesLeaderboard(), {
      wrapper: wrapper(),
    });
    expect(result.current.isLoading).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15001);
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchAnalyticsSignals,
  fetchSearchConsoleSignals,
  normalizeAnalyticsResponse,
  normalizeSearchConsoleResponse,
} from "../src/index.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
});

describe("google connectors", () => {
  it("normalizes Search Console rows into connector signals", () => {
    const result = normalizeSearchConsoleResponse(
      {
        rows: [
          {
            keys: ["https://atlas.example/about"],
            clicks: 12,
            impressions: 430,
            ctr: 0.0279,
            position: 8.2,
          },
        ],
      },
      "2026-04-17T00:00:00.000Z",
    );

    expect(result[0]).toEqual({
      source: "search_console",
      target: "https://atlas.example/about",
      capturedAt: "2026-04-17T00:00:00.000Z",
      metrics: {
        clicks: 12,
        impressions: 430,
        ctr: 0.0279,
        position: 8.2,
      },
    });
  });

  it("normalizes GA4 rows into connector signals", () => {
    const result = normalizeAnalyticsResponse(
      {
        rows: [
          {
            dimensionValues: [{ value: "/about" }],
            metricValues: [{ value: "123" }, { value: "0.45" }],
          },
        ],
      },
      {
        baseUrl: "https://atlas.example",
      },
      "2026-04-17T00:00:00.000Z",
    );

    expect(result[0]).toEqual({
      source: "ga4",
      target: "https://atlas.example/about",
      capturedAt: "2026-04-17T00:00:00.000Z",
      metrics: {
        sessions: 123,
        engagementRate: 0.45,
      },
    });
  });

  it("fetches Search Console data with bearer auth and returns normalized signals", async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          rows: [
            {
              keys: ["https://atlas.example/docs"],
              clicks: 4,
              impressions: 99,
              ctr: 0.04,
              position: 10.5,
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as typeof globalThis.fetch;

    const result = await fetchSearchConsoleSignals({
      siteUrl: "sc-domain:atlas.example",
      accessToken: "token-123",
      request: {
        startDate: "2026-04-01",
        endDate: "2026-04-17",
        dimensions: ["page"],
        rowLimit: 10,
      },
    });

    expect(result[0]?.source).toBe("search_console");
    expect(result[0]?.target).toBe("https://atlas.example/docs");
    expect(vi.mocked(globalThis.fetch).mock.calls[0]?.[0]).toBe(
      "https://searchconsole.googleapis.com/webmasters/v3/sites/sc-domain%3Aatlas.example/searchAnalytics/query",
    );
  });

  it("fetches GA4 data with bearer auth and returns normalized signals", async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          rows: [
            {
              dimensionValues: [{ value: "/pricing" }],
              metricValues: [{ value: "75" }, { value: "0.22" }],
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }) as typeof globalThis.fetch;

    const result = await fetchAnalyticsSignals({
      propertyId: "properties/123456",
      accessToken: "token-456",
      baseUrl: "https://atlas.example",
      request: {
        startDate: "2026-04-01",
        endDate: "2026-04-17",
      },
    });

    expect(result[0]?.source).toBe("ga4");
    expect(result[0]?.target).toBe("https://atlas.example/pricing");
    expect(vi.mocked(globalThis.fetch).mock.calls[0]?.[0]).toBe(
      "https://analyticsdata.googleapis.com/v1beta/properties/123456:runReport",
    );
  });
});

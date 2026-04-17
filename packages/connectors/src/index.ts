import type { ConnectorSignal } from "../../core/src/index.js";

type SearchConsoleRow = {
  keys?: string[];
  clicks?: number;
  impressions?: number;
  ctr?: number;
  position?: number;
};

type SearchConsoleResponse = {
  rows?: SearchConsoleRow[];
};

type AnalyticsRow = {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
};

type AnalyticsResponse = {
  rows?: AnalyticsRow[];
};

export function normalizeSearchConsoleResponse(
  payload: SearchConsoleResponse,
  capturedAt = new Date().toISOString(),
): ConnectorSignal[] {
  return (payload.rows ?? [])
    .filter((row) => row.keys?.[0])
    .map((row) => ({
      source: "search_console" as const,
      target: row.keys![0]!,
      capturedAt,
      metrics: {
        clicks: row.clicks ?? 0,
        impressions: row.impressions ?? 0,
        ctr: row.ctr ?? 0,
        position: row.position ?? 0,
      },
    }));
}

export function normalizeAnalyticsResponse(
  payload: AnalyticsResponse,
  context: { baseUrl: string },
  capturedAt = new Date().toISOString(),
): ConnectorSignal[] {
  return (payload.rows ?? [])
    .filter((row) => row.dimensionValues?.[0]?.value)
    .map((row) => ({
      source: "ga4" as const,
      target: new URL(row.dimensionValues![0]!.value ?? "/", context.baseUrl).toString(),
      capturedAt,
      metrics: {
        sessions: Number(row.metricValues?.[0]?.value ?? 0),
        engagementRate: Number(row.metricValues?.[1]?.value ?? 0),
      },
    }));
}

async function fetchJson<T>(url: string, accessToken: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function fetchSearchConsoleSignals(input: {
  siteUrl: string;
  accessToken: string;
  request: {
    startDate: string;
    endDate: string;
    dimensions?: string[];
    rowLimit?: number;
  };
}): Promise<ConnectorSignal[]> {
  const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(input.siteUrl)}/searchAnalytics/query`;
  const payload = await fetchJson<SearchConsoleResponse>(url, input.accessToken, input.request);
  return normalizeSearchConsoleResponse(payload);
}

export async function fetchAnalyticsSignals(input: {
  propertyId: string;
  accessToken: string;
  baseUrl: string;
  request: {
    startDate: string;
    endDate: string;
  };
}): Promise<ConnectorSignal[]> {
  const propertyId = input.propertyId.replace(/^properties\//, "");
  const url = `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`;
  const payload = await fetchJson<AnalyticsResponse>(url, input.accessToken, {
    dimensions: [{ name: "landingPagePlusQueryString" }],
    metrics: [{ name: "sessions" }, { name: "engagementRate" }],
    dateRanges: [{ startDate: input.request.startDate, endDate: input.request.endDate }],
  });

  return normalizeAnalyticsResponse(payload, { baseUrl: input.baseUrl });
}

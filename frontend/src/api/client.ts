const DEFAULT_API_URL = "http://localhost:3000";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

function getApiUrl(path: string): URL {
  const baseUrl = import.meta.env.VITE_API_URL?.trim() || DEFAULT_API_URL;
  const normalizedBaseUrl = `${baseUrl.replace(/\/+$/, "")}/`;
  return new URL(path.replace(/^\/+/, ""), normalizedBaseUrl);
}

function isFormData(body: BodyInit | null | undefined): body is FormData {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

function createRequestInit(options: RequestInit, token: string | null): RequestInit {
  const headers = new Headers(options.headers);
  if (isFormData(options.body)) {
    headers.delete("Content-Type");
  } else if (options.body !== undefined && options.body !== null) {
    if (typeof options.body === "string" && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return {
    ...options,
    headers,
    credentials: "include",
  };
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toApiError(response: Response, body: unknown): ApiError {
  const responseMessage = isRecord(body) ? body.message : undefined;
  const message =
    typeof responseMessage === "string"
      ? responseMessage
      : Array.isArray(responseMessage)
        ? responseMessage.map(String).join(", ")
        : typeof body === "string" && body
          ? body
          : response.statusText || "Request failed";
  const details = isRecord(body) && "details" in body ? body.details : body;

  return new ApiError(response.status, message, details);
}

async function parseResponse<T>(response: Response): Promise<T> {
  const body = await readResponseBody(response);
  if (!response.ok) {
    throw toApiError(response, body);
  }
  return body as T;
}

async function performRefresh(): Promise<string> {
  const response = await fetch(
    getApiUrl("/auth/refresh"),
    createRequestInit({ method: "POST" }, null),
  );
  const body = await readResponseBody(response);

  if (!response.ok) {
    setAccessToken(null);
    throw toApiError(response, body);
  }

  const refreshedToken =
    isRecord(body) && typeof body.accessToken === "string" ? body.accessToken : null;
  if (!refreshedToken) {
    setAccessToken(null);
    throw new ApiError(response.status, "Refresh response did not include an access token", body);
  }

  setAccessToken(refreshedToken);
  return refreshedToken;
}

async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = performRefresh();
  }

  const inFlightRefresh = refreshPromise;
  try {
    return await inFlightRefresh;
  } finally {
    if (refreshPromise === inFlightRefresh) {
      refreshPromise = null;
    }
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = getApiUrl(path);
  const request = () => fetch(url, createRequestInit(options, accessToken));
  const response = await request();

  const endpoint = url.pathname.replace(/\/+$/, "");
  const isAuthEndpoint = endpoint.endsWith("/auth/login") || endpoint.endsWith("/auth/refresh");
  if (response.status !== 401 || isAuthEndpoint) {
    return parseResponse<T>(response);
  }

  await refreshAccessToken();
  return parseResponse<T>(await request());
}

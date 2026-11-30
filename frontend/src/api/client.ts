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
let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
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

async function fetchWithErrorHandling(url: URL, options: RequestInit): Promise<Response> {
  try {
    return await fetch(url, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(0, "Network error");
    }
    throw error;
  }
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
  try {
    const response = await fetchWithErrorHandling(
      getApiUrl("/auth/refresh"),
      createRequestInit({ method: "POST" }, null),
    );
    const body = await readResponseBody(response);

    if (!response.ok) {
      throw toApiError(response, body);
    }

    const refreshedToken =
      isRecord(body) && typeof body.accessToken === "string" ? body.accessToken : null;
    if (!refreshedToken) {
      throw new ApiError(response.status, "Refresh response did not include an access token", body);
    }

    setAccessToken(refreshedToken);
    return refreshedToken;
  } catch (error) {
    setAccessToken(null);
    unauthorizedHandler?.();
    throw error;
  }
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
  const request = () => fetchWithErrorHandling(url, createRequestInit(options, accessToken));
  const response = await request();

  const pathSegments = url.pathname.split("/").filter(Boolean);
  const authIndex = pathSegments.lastIndexOf("auth");
  const authPath = authIndex === -1 ? null : pathSegments.slice(authIndex);
  const shouldSkipRefresh = authPath !== null && !(authPath.length === 2 && authPath[1] === "me");
  if (response.status !== 401 || shouldSkipRefresh) {
    return parseResponse<T>(response);
  }

  await refreshAccessToken();
  return parseResponse<T>(await request());
}

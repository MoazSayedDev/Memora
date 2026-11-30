import { ApiError, apiFetch, setAccessToken } from "./client";

export type AuthUser = {
  id: string;
  username: string | null;
  name: string;
  email: string;
  isEmailVerified: boolean;
};

type AuthResponse = {
  accessToken: string;
  user: AuthUser;
};

type MessageResponse = {
  message: string;
};

type Credentials = {
  email: string;
  password: string;
};

type Registration = Credentials & {
  username: string;
};

export async function register(input: Registration): Promise<AuthUser> {
  const response = await apiFetch<{ user: AuthUser }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return response.user;
}

export async function login(input: Credentials): Promise<AuthUser> {
  const response = await apiFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  setAccessToken(response.accessToken);
  return response.user;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch<MessageResponse>("/auth/logout", { method: "POST" });
  } finally {
    setAccessToken(null);
  }
}

export async function restoreSession(): Promise<AuthUser | null> {
  try {
    const response = await apiFetch<AuthResponse>("/auth/refresh", { method: "POST" });
    setAccessToken(response.accessToken);
    return response.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      setAccessToken(null);
      return null;
    }
    throw error;
  }
}

export function verifyEmail(token: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export function resendVerification(email: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function forgotPassword(email: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(token: string, password: string): Promise<MessageResponse> {
  return apiFetch<MessageResponse>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

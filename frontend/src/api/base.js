// src/api/base.js
const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/anyblog";

export async function request(
  path,
  { method = "GET", body, token, headers = {}, signal } = {}
) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;

  const isFormData = body instanceof FormData;
  if (body && !isFormData) h["Content-Type"] = "application/json";

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: h,
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    signal,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
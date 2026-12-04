// src/api/notifications.js
import { request } from "./base.js";

// Safely encode database IDs.
const encodeId = (id) => encodeURIComponent(String(id ?? ""));

// The backend wraps payloads as { success, message, data }.
const unwrap = (response) => response?.data ?? null;

// ============================================================
// NOTIFICATION API
// ============================================================

export const notificationApi = {
  // Get a page of notifications. `before` is the nextCursor of the previous page.
  list: ({ limit, before } = {}, token) => {
    const params = new URLSearchParams();
    if (limit) params.set("limit", String(limit));
    if (before) params.set("before", before);

    const query = params.toString();

    return request(`/notifications${query ? `?${query}` : ""}`, {
      token,
    }).then(unwrap);
  },

  // Get the unread badge count.
  unreadCount: (token) =>
    request("/notifications/unread-count", { token }).then(unwrap),

  // Mark one notification as read.
  markRead: (id, token) =>
    request(`/notifications/${encodeId(id)}/read`, {
      method: "PATCH",
      token,
    }),

  // Mark every notification as read.
  markAllRead: (token) =>
    request("/notifications/read-all", {
      method: "PATCH",
      token,
    }),

  // Delete a notification.
  remove: (id, token) =>
    request(`/notifications/${encodeId(id)}`, {
      method: "DELETE",
      token,
    }),
};
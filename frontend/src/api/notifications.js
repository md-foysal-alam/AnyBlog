// src/api/notifications.js
import { request } from "./base.js";

const encodeId = (id) => encodeURIComponent(String(id ?? ""));

const unwrap = (response) => {
  if (response?.success === false) {
    throw new Error(response.message || "Notification request failed.");
  }
  return response?.data ?? null;
};

export const notificationApi = {
  list: ({ limit = 20, before } = {}, token) => {
    const params = new URLSearchParams();
    params.set("limit", String(limit));
    if (before) params.set("before", before);

    return request(`/notifications?${params.toString()}`, { token }).then(unwrap);
  },

  unreadCount: (token) =>
    request("/notifications/unread-count", { token }).then(unwrap),

  markRead: (id, token) =>
    request(`/notifications/${encodeId(id)}/read`, {
      method: "PATCH",
      token,
    }),

  markAllRead: (token) =>
    request("/notifications/read-all", {
      method: "PATCH",
      token,
    }),

  remove: (id, token) =>
    request(`/notifications/${encodeId(id)}`, {
      method: "DELETE",
      token,
    }),
};

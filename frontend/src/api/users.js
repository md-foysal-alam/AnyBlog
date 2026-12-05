import { request } from "./base.js";

export const userApi = {
  getProfile: (username, token) =>
    request(`/user/${encodeURIComponent(username)}`, { token }),

  // Backend follow routes live at /users/:userId/follow (plural, UUID).
  follow: (userId, token) =>
    request(`/users/${encodeURIComponent(userId)}/follow`, {
      method: "POST",
      token,
    }),

  unfollow: (userId, token) =>
    request(`/users/${encodeURIComponent(userId)}/follow`, {
      method: "DELETE",
      token,
    }),
};
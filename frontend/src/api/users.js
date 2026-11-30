import { request } from "./base.js";

export const userApi = {
  getProfile: (username, token) =>
    request(`/users/${encodeURIComponent(username)}`, { token }),

  follow: (username, token) =>
    request(`/users/${encodeURIComponent(username)}/follow`, {
      method: "POST",
      token,
    }),

  unfollow: (username, token) =>
    request(`/users/${encodeURIComponent(username)}/follow`, {
      method: "DELETE",
      token,
    }),
};

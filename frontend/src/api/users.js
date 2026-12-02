import { request } from "./base.js";

export const userApi = {
  getProfile: (username, token) =>
    request(`/user/${encodeURIComponent(username)}`, { token }),

  follow: (username, token) =>
    request(`/user/${encodeURIComponent(username)}/follow`, {
      method: "POST",
      token,
    }),

  unfollow: (username, token) =>
    request(`/user/${encodeURIComponent(username)}/follow`, {
      method: "DELETE",
      token,
    }),
};

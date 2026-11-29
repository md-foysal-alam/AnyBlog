import { request } from "./base.js";

export const userApi = {
  getProfile: (username, token) =>
    request(`/users/${encodeURIComponent(username)}`, { token }),
};
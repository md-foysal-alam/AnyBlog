import { request } from "./base.js";

export const searchApi = {
  search: (query, { signal } = {}) => {
    const params = new URLSearchParams({ q: query });
    return request(`/search?${params.toString()}`, { signal }).then((response) => {
      if (response?.success === false) {
        throw new Error(response.message || "Search failed.");
      }

      return response?.data ?? { users: [], posts: [] };
    });
  },
};

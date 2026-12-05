const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/anyblog"
).replace(/\/+$/, "");

export const MAX_IMAGE_COUNT = 10;
export const MAX_IMAGE_MB = 5;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;

export async function uploadPostImage(file, token) {
  const formData = new FormData();
  formData.append("image", file);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/upload`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
  } catch {
    throw new Error("Network error. Could not upload image.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || "Image upload failed.");
  }

  const imageUrl = data?.data?.url;
  if (typeof imageUrl !== "string" || !imageUrl) {
    throw new Error("Image uploaded, but the server did not return its URL.");
  }

  return imageUrl;
}

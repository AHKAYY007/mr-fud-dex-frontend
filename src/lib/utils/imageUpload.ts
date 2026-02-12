"use client";
import toast from "react-hot-toast";
export const uploadImageWithRetry = async (
  file: File | Blob
): Promise<string | null> => {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) throw new Error("Initial upload failed");

    const data = await res.json();
    return data.imageUrl;
  } catch (error) {
    toast.error("Image upload failed. Retrying...");
    console.error("First upload attempt failed:", error);

    // Retry once
    try {
      const retryRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!retryRes.ok) throw new Error("Retry upload failed");

      const retryData = await retryRes.json();
      return retryData.imageUrl;
    } catch (retryError) {
      toast.error("Image upload failed after retry.");
      console.error("Retry upload failed:", retryError);
      return null;
    }
  }
};



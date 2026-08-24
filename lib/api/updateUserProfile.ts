"use server";

import axios from "axios";
import { env } from "@/lib/env";

const BACKEND_URL = env.BACKEND_URL;

export async function updateUsername(address: string, newUsername: string) {
  try {
    const response = await axios.put(
      `${BACKEND_URL}/api/v1/profile/${address}`,
      {
        displayName: newUsername,
      },
    );

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "update username error:",
        error.response?.data || error.message,
      );
      //   throw new Error(error.response?.data?.message || "Error Updating username");
       
      return {
        success: false,
        error:
          (error as import("axios").AxiosError).response?.data ||
          (error as Error).message,
      };
    }
  }
}

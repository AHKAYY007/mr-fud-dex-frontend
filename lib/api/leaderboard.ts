"use server";
// /leaderboard/tokens

import axios from "axios";
import { env } from "@/lib/env";

const BACKEND_URL = env.BACKEND_URL;

export async function fetchLeaderboardTokens() {
  try {
    const response = await axios.get(
      `${BACKEND_URL}/api/v1//leaderboard/tokens`,
    );
    console.log("fetched leaderboard tokens:", response.data);
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching leaderboard tokens:",
      (error as Error).message,
    );
    return [];
  }
}

// /leaderboard/referrals;

export async function fetchLeaderboardReferrals() {
  try {
    const response = await axios.get(
      `${BACKEND_URL}/api/v1/leaderboard/referrals`,
    );
    console.log("fetched leaderboard referrals:", response.data);
    return response.data;
  } catch (error) {
    console.error(
      "Error fetching leaderboard referrals:",
      (error as Error).message,
    );
    return [];
  }
}

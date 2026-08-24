"use server";
import axios from "axios";
import { env } from "@/lib/env";

const BACKEND_URL = env.BACKEND_URL;

export async function fetchTokenTrades(address: string) {
  try {
    const response = await axios.get(
      `${BACKEND_URL}/api/v1/transactions/token/${address}`,
    );

    const data = response.data;

    // console.log("Trades data:", data);
    return data;
  } catch (error) {
    console.error("Error fetching trades data:", (error as Error).message);
    return [];
  }
}

// /transactions/token/:tokenaddres

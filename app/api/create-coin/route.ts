import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  const body = await req.formData();
  const token = body.get("cf-turnstile-response");

  const formData = new URLSearchParams();
  formData.append("secret", env.TURNSTILE_SECRET_KEY || "");
  formData.append("response", typeof token === "string" ? token : "");

  const res = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      body: formData,
    },
  );

  const result = await res.json();
  if (!result.success) {
    return NextResponse.json({ error: "CAPTCHA failed" }, { status: 400 });
  }

  // success — continue flow
  return NextResponse.json({ message: "Verified!" });
}

import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { env } from "@/lib/env";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Invalid file" }, { status: 400 });
  }

  const buffer = await file.arrayBuffer();
  const blob = new Blob([buffer]);

  const data = new FormData();
  data.append("file", blob, file.name);
  if (env.CLOUDINARY_UPLOAD_PRESET) {
    data.append("upload_preset", env.CLOUDINARY_UPLOAD_PRESET);
  }

  try {
    const cloudinaryRes = await axios.post(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,
      data,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      },
    );

    const imageUrl = cloudinaryRes.data.secure_url;
    return NextResponse.json({ imageUrl });
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "Something went wrong";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

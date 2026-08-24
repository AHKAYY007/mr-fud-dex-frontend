"use client";
import React, { useState, useEffect, DragEvent, ChangeEvent } from "react";
import Image from "next/image";
import { useImageContext } from "../context/ImageContext";
import { usePathname, useSearchParams } from "next/navigation";
import { useImageCompressor } from "@/hooks/useImageCompressor";
import CategoryCard from "./category-card";
import { IoCloseCircle } from "react-icons/io5";

const MediaUpload: React.FC = () => {
  const pathName = usePathname();
  const searchParams = useSearchParams();
  const isCampaign = pathName === "/create/campaign";
  const { file, setFile } = useImageContext();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const { compressImage, error, loading } = useImageCompressor();

  const isImageFile = (file: File) => file.type.startsWith("image/");

  const processFile = async (file: File) => {
    if (!isImageFile(file)) return;

    setLocalError(null);
    setFile(null);
    setPreviewUrl(null);

    const compressed = await compressImage(file, {
      targetRatio: 1,
      label: "Recommended: 1:1 (square)",
    });

    if (compressed) {
      setFile(compressed);
      setPreviewUrl(URL.createObjectURL(compressed));
    } else {
      setLocalError("Image could not be processed. Please check dimensions.");
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const uploaded = e.target.files?.[0];
    if (uploaded) processFile(uploaded);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) processFile(dropped);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => e.preventDefault();

  const handleRemoveImage = () => {
    setFile(null);
    setPreviewUrl(null);
    setLocalError(null);
  };

  // fill image from url param ifpresent
  useEffect(() => {
    const imageUrl = searchParams.get("image");
    if (imageUrl && !file) {
      setFile(imageUrl);
      setPreviewUrl(imageUrl);
    }
  }, [searchParams, file, setFile]);

  return (
    <div className="w-full">
      {isCampaign && (
        <p className="text-left mb-2 font-medium text-sm">Project image</p>
      )}
      <div className="p-2.5 mb-2 cardthreebg rounded-[13px] flex flex-col w-full h-full items-center justify-center">
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          className="w-full h-full border-[0.5px] border-dashed border-[#9a9a9a] rounded-[12px] flex flex-col items-center justify-center py-14 px-6 gap-2"
        >
          <p className="text-white font-bold text-lg">Select image to upload</p>
          <p className="text-sm text-[#87DDFF]">or drag and drop it here</p>
          <p className="text-xs text-gray-400 italic">
            Recommended dimensions: 1:1 (square)
          </p>

          <label className="bg-[#00C3FE] text-white px-4 py-2 rounded-full cursor-pointer">
            Select Image
            <input
              type="file"
              className="hidden"
              onChange={handleFileChange}
              accept="image/*"
            />
          </label>

          {(error || localError) && (
            <p className="text-[#ff5e5e] text-sm mt-2 text-center">
              {error || localError}
            </p>
          )}

          {previewUrl && (
            <div className="relative mt-4 rounded-md overflow-hidden h-24 w-24">
              <Image
                src={previewUrl}
                alt="Preview"
                width={200}
                height={200}
                className="rounded-md border border-[#2A2A2A] w-full h-full object-cover"
              />
              <button
                onClick={handleRemoveImage}
                className="absolute top-1 right-1 text-white bg-black bg-opacity-50 rounded-full p-1 hover:bg-opacity-80"
                aria-label="Remove image"
              >
                <IoCloseCircle size={20} />
              </button>
            </div>
          )}

          {typeof file === "object" && file && "name" in file && (
            <p className="mt-2 text-white text-sm">Selected: {file.name}</p>
          )}

          {loading && (
            <div className="flex justify-center items-center h-20">
              <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white" />
            </div>
          )}
        </div>
      </div>
      {isCampaign && <CategoryCard />}
    </div>
  );
};

export default MediaUpload;

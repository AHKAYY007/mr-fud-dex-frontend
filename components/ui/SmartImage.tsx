"use client";

import Image, { ImageProps } from "next/image";
import { useState } from "react";

type SmartImageProps = ImageProps & {
  placeholderSrc?: string;
};

export default function SmartImage({
  src,
  placeholderSrc = "/mrfud placeholder.webp",
  width,
  height,
  ...props
}: SmartImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);

  const useFill = !width && !height;

  return (
    <div
      className="flex items-center justify-center w-fit min-w-4"
      style={{
        position: "relative",
        width: useFill ? "100%" : `${width}px`,
        height: useFill ? "100%" : `${height}px`,
        backgroundImage: `url(${placeholderSrc})`,
        backgroundSize: "contain",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      {useFill ? (
        <Image
          {...props}
          src={src}
          alt={props.alt || "image"}
          fill
          onLoad={() => setIsLoaded(true)}
          style={{
            objectFit: "cover",
            opacity: isLoaded ? 1 : 0,
            transition: "opacity 0.5s ease-in-out",
          }}
        />
      ) : (
        <Image
          {...props}
          src={src}
          alt={props.alt || "image"}
          width={width}
          height={height}
          onLoad={() => setIsLoaded(true)}
          style={{
            objectFit: "cover",
            opacity: isLoaded ? 1 : 0,
            transition: "opacity 0.5s ease-in-out",
          }}
        />
      )}
    </div>
  );
}

import { preload } from "react-dom";
import { imageUrl } from "@/lib/image-url";

const WIDTHS = [384, 640, 828, 1080, 1440];

/** A server-rendered Cloudinary <img>. No client code, unlike next/image. */
export function Img({ image, sizes, eager = false, className = "" }: {
  image: { publicId: string; width: number; height: number; alt: string; color: string };
  sizes: string; eager?: boolean; className?: string;
}) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const style = { backgroundColor: image.color };
  if (!cloudName) return <div role="img" aria-label={image.alt} className={className} style={{ ...style, aspectRatio: `${image.width}/${image.height}` }} />;
  const at = (w: number) => imageUrl(cloudName, image.publicId).replace("/image/upload/", `/image/upload/c_limit,f_auto,q_auto,w_${w}/`);
  const srcSet = WIDTHS.map((w) => `${at(w)} ${w}w`).join(", ");
  if (eager) preload(at(828), { as: "image", imageSrcSet: srcSet, imageSizes: sizes, fetchPriority: "high" });
  return (
    // eslint-disable-next-line @next/next/no-img-element -- srcset is built for Cloudinary without shipping next/image to the client
    <img src={at(828)} srcSet={srcSet} sizes={sizes} width={image.width} height={image.height} alt={image.alt}
      loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" className={className} style={style} />
  );
}

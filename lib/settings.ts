import "server-only";
import { cache } from "react";
import { connectDb } from "./db";
import { Settings } from "./models/settings";

export const getSettings = cache(async () => {
  await connectDb();
  const doc = await Settings.findById("settings").lean();
  return {
    siteName: doc?.siteName ?? "",
    logo: doc?.logo
      ? { publicId: doc.logo.publicId, width: doc.logo.width, height: doc.logo.height, alt: doc.logo.alt ?? "", color: doc.logo.color }
      : null,
    phone: doc?.phone ?? "",
    email: doc?.email ?? "",
    social: {
      facebook: doc?.social?.facebook ?? "",
      instagram: doc?.social?.instagram ?? "",
      youtube: doc?.social?.youtube ?? "",
      tiktok: doc?.social?.tiktok ?? "",
    },
    // The pixel ID is public (it is in the page source). The CAPI token never leaves the server.
    pixelId: doc?.pixel?.enabled && /^\d{8,20}$/.test(doc.pixel.pixelId ?? "") ? doc.pixel.pixelId : "",
    announcement: doc?.announcement ?? "",
    categories: (doc?.categories ?? [])
      .map(({ id, name, slug, order }) => ({ id, name, slug, order }))
      .sort((a, b) => a.order - b.order),
    delivery: {
      insideDhaka: doc?.delivery?.insideDhaka ?? 120,
      outsideDhaka: doc?.delivery?.outsideDhaka ?? 150,
    },
    homeHero: {
      image: doc?.homeHero?.image
        ? { publicId: doc.homeHero.image.publicId, width: doc.homeHero.image.width, height: doc.homeHero.image.height, alt: doc.homeHero.image.alt ?? "", color: doc.homeHero.image.color }
        : null,
      heading: doc?.homeHero?.heading ?? "",
      subheading: doc?.homeHero?.subheading ?? "",
      buttonLabel: doc?.homeHero?.buttonLabel ?? "",
    },
    brandStory: { title: doc?.brandStory?.title ?? "", text: doc?.brandStory?.text ?? "" },
    orderLimits: {
      perPhonePerHour: doc?.orderLimits?.perPhonePerHour ?? 3,
      perIpPerHour: doc?.orderLimits?.perIpPerHour ?? 60,
    },
    landingFooter: {
      show: doc?.landingFooter?.show ?? true,
      links: (doc?.landingFooter?.links ?? []).map(({ label, url }) => ({ label, url })),
    },
  };
});

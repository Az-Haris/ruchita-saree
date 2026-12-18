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
    announcement: doc?.announcement ?? "",
    categories: (doc?.categories ?? [])
      .map(({ id, name, slug, order }) => ({ id, name, slug, order }))
      .sort((a, b) => a.order - b.order),
    delivery: {
      insideDhaka: doc?.delivery?.insideDhaka ?? 120,
      outsideDhaka: doc?.delivery?.outsideDhaka ?? 150,
    },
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

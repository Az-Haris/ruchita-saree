import "server-only";
import { cache } from "react";
import { connectDb } from "./db";
import { Settings } from "./models/settings";

export const getPublicSettings = cache(async () => {
  await connectDb();
  const doc = await Settings.findById("settings").select("siteName").lean();
  return { siteName: doc?.siteName ?? "" };
});

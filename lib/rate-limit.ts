import "server-only";
import { createHash } from "node:crypto";
import { connectDb } from "./db";
import { RateLimit } from "./models/rate-limit";

// Keys are hashed so emails, IPs and (later) phone numbers are not stored in clear text.
const idFor = (key: string) => createHash("sha256").update(key).digest("hex");

/** Atomically counts one hit. Returns false once `limit` is exceeded within the window. */
export async function consume(key: string, limit: number, windowSec: number): Promise<boolean> {
  await connectDb();
  const id = idFor(key);
  const now = new Date();
  const reset = new Date(now.getTime() + windowSec * 1000);
  // The TTL monitor runs about once a minute, so expiry is also checked here.
  const expired = { $lte: [{ $ifNull: ["$expiresAt", now] }, now] };
  const run = () =>
    RateLimit.findOneAndUpdate(
      { _id: id },
      [
        {
          $set: {
            count: { $cond: [expired, 1, { $add: ["$count", 1] }] },
            expiresAt: { $cond: [expired, reset, "$expiresAt"] },
          },
        },
      ],
      { upsert: true, returnDocument: "after", updatePipeline: true },
    ).lean();
  const doc = await run().catch((error: { code?: number }) => {
    if (error.code === 11000) return run(); // two first hits raced on the upsert
    throw error;
  });
  return (doc?.count ?? 1) <= limit;
}

export async function clear(key: string): Promise<void> {
  await connectDb();
  await RateLimit.deleteOne({ _id: idFor(key) });
}

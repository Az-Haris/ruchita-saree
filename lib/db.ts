import mongoose from "mongoose";

type Cache = { promise: Promise<typeof mongoose> | null };

// Stored on globalThis so warm serverless invocations and dev hot reloads reuse one pool.
const globalRef = globalThis as typeof globalThis & { __mongoose?: Cache };
const cache: Cache = (globalRef.__mongoose ??= { promise: null });

export async function connectDb(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  cache.promise ??= mongoose
    .connect(uri, { maxPoolSize: 10, serverSelectionTimeoutMS: 8000 })
    .catch((error) => {
      cache.promise = null; // let the next request retry
      throw error;
    });
  return cache.promise;
}

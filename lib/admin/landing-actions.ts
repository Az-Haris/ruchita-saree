"use server";

import { isValidObjectId } from "mongoose";
import { draftSchema, publishProblem, type Block } from "../blocks/schema";
import { connectDb } from "../db";
import { parseLanding } from "../landing";
import { Product } from "../models/product";
import { revalidateProduct } from "../revalidate";
import { getAdminForAction } from "./auth";
import { expired, type ActionResult } from "./result";

const STALE = "This landing page was changed in another tab. Reload the page to get the latest version.";

export async function saveLanding(
  id: string,
  revision: number,
  input: unknown,
  publish: boolean,
): Promise<ActionResult<{ revision: number }>> {
  if (!(await getAdminForAction())) return expired;
  if (typeof id !== "string" || !isValidObjectId(id) || !Number.isSafeInteger(revision))
    return { ok: false, error: "This product no longer exists." };
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Some block content is invalid or too long." };
  const { blocks, stickyBar } = parsed.data;
  if (publish) {
    const problem = publishProblem(blocks as Block[]);
    if (problem) return { ok: false, error: problem };
  }
  await connectDb();
  const product = await Product.findOneAndUpdate(
    // Products created before the builder existed have no landing.revision yet.
    { _id: id, deletedAt: null, "landing.revision": revision === 0 ? { $in: [0, null] } : revision },
    {
      $set: {
        "landing.draftBlocks": blocks,
        "landing.draftStickyBar": stickyBar,
        ...(publish && { "landing.blocks": blocks, "landing.stickyBar": stickyBar }),
      },
      $inc: { "landing.revision": 1 },
    },
    { returnDocument: "after" },
  ).lean();
  if (!product) return { ok: false, error: STALE };
  if (publish) revalidateProduct([product.slug]);
  return { ok: true, revision: product.landing.revision };
}

export async function copyLandingBlocks(fromId: string): Promise<ActionResult<{ blocks: Block[] }>> {
  if (!(await getAdminForAction())) return expired;
  if (typeof fromId !== "string" || !isValidObjectId(fromId)) return { ok: false, error: "That product no longer exists." };
  await connectDb();
  const p = await Product.findOne({ _id: fromId, deletedAt: null }).select("landing").lean();
  if (!p) return { ok: false, error: "That product no longer exists." };
  const { blocks } = parseLanding(p.landing?.draftBlocks?.length ? p.landing.draftBlocks : p.landing?.blocks, true);
  return { ok: true, blocks: blocks.map((b) => ({ ...b, id: crypto.randomUUID() })) };
}

import { describe, expect, it } from "vitest";
import { blockDefs, blockSchema, blockTypes, newBlock, publishProblem, starterBlocks } from "@/lib/blocks/schema";
import { videoEmbed } from "@/lib/blocks/video";

describe("block registry", () => {
  it.each(blockTypes)("%s: defaults are valid and it has at least two variants", (type) => {
    expect(blockSchema.safeParse(newBlock(type)).success).toBe(true);
    expect(blockDefs[type].variants.length).toBeGreaterThanOrEqual(2);
  });
  it("starter page is publishable", () => expect(publishProblem(starterBlocks())).toBeNull());
  it("needs exactly one visible order block", () => {
    expect(publishProblem([newBlock("hero")])).toMatch(/exactly one/);
    expect(publishProblem([newBlock("order"), newBlock("order")])).toMatch(/exactly one/);
    expect(publishProblem([{ ...newBlock("order"), hidden: true }])).toMatch(/hidden/);
  });
});

describe("videoEmbed", () => {
  it.each(["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ", "https://m.youtube.com/shorts/dQw4w9WgXcQ"])("%s", (u) =>
    expect(videoEmbed(u)?.src).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"),
  );
  it("facebook", () => expect(videoEmbed("https://www.facebook.com/watch/?v=123")?.src).toMatch(/^https:\/\/www\.facebook\.com\/plugins\/video/));
  it.each(["javascript:alert(1)", "https://evil.com/watch?v=dQw4w9WgXcQ", "not a url", "https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ"])("rejects %s", (u) =>
    expect(videoEmbed(u)).toBeNull(),
  );
});

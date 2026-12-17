import { describe, expect, it } from "vitest";
import { signParams } from "@/lib/cloudinary";
import loader from "@/lib/image-loader";

// Worked examples from Cloudinary's "Generating authentication signatures" docs.
describe("signParams", () => {
  it("matches the timestamp-only example", () => {
    expect(signParams({ timestamp: 1315060510 }, "abcd")).toBe("a21ad0f63beb4de2e5575204b79ab90bffb02c10");
  });
  it("sorts parameters before signing", () => {
    expect(
      signParams({ timestamp: 1315060510, public_id: "sample_image", eager: "w_400,h_300,c_pad|w_260,h_200,c_crop" }, "abcd"),
    ).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });
});

describe("image loader", () => {
  it("adds format, quality and width", () => {
    expect(loader({ src: "https://res.cloudinary.com/demo/image/upload/saree-store/x", width: 640 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/c_limit,f_auto,q_auto,w_640/saree-store/x",
    );
  });
  it("leaves other sources alone", () => {
    expect(loader({ src: "/icon.png", width: 64 })).toBe("/icon.png");
  });
});

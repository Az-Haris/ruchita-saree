import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

export const revalidate = 86400;
export const metadata: Metadata = { title: "শর্তাবলি" };

// Placeholder text. Replace with your own policy before launch.
export default async function Page() {
  const { phone, email } = await getSettings();
  return (
    <article className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-4xl text-maroon">শর্তাবলি</h1>
      <div className="space-y-4">
        <p>সব অর্ডার ক্যাশ অন ডেলিভারি। অর্ডারের পর আমরা ফোনে কনফার্ম করি।</p>
        <p>যোগাযোগ: {phone || email || "—"}</p>
        <p className="text-sm">(এটি সাময়িক লেখা। দোকানের নিজস্ব শর্তাবলি দিয়ে বদলে নিন।)</p>
      </div>
    </article>
  );
}

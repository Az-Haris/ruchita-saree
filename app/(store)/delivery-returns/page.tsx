import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

export const revalidate = 86400;
export const metadata: Metadata = { title: "ডেলিভারি ও রিটার্ন" };

// Placeholder text. Replace with your own policy before launch.
export default async function Page() {
  const { delivery } = await getSettings();
  return (
    <article className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-4xl text-maroon">ডেলিভারি ও রিটার্ন</h1>
      <div className="space-y-4">
        <p>ডেলিভারি চার্জ: ঢাকার ভিতরে ৳{delivery.insideDhaka}, ঢাকার বাইরে ৳{delivery.outsideDhaka}। কিছু পণ্যে আলাদা বা ফ্রি ডেলিভারি থাকতে পারে।</p>
        <p>পণ্য হাতে পেয়ে টাকা পরিশোধ করুন।</p>
        <p className="text-sm">(রিটার্ন নীতি এখানে যোগ করুন।)</p>
      </div>
    </article>
  );
}

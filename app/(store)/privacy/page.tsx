import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

export const revalidate = 86400;
export const metadata: Metadata = { title: "প্রাইভেসি পলিসি" };

// Placeholder text. Replace with your own policy before launch.
export default async function Page() {
  const { phone, email } = await getSettings();
  return (
    <article className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-6 text-4xl text-maroon">প্রাইভেসি পলিসি</h1>
      <div className="space-y-4">
        <p>অর্ডারের জন্য আপনার নাম, ফোন নম্বর ও ঠিকানা নেওয়া হয়। এই তথ্য শুধু অর্ডার কনফার্ম ও ডেলিভারির কাজে ব্যবহার করা হয়।</p>
        <p>যোগাযোগ: {phone || email || "—"}</p>
        <p className="text-sm">(এটি সাময়িক লেখা। দোকানের নিজস্ব পলিসি দিয়ে বদলে নিন।)</p>
      </div>
    </article>
  );
}

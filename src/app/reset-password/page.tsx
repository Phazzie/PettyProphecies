import { Suspense } from "react"
import Link from "next/link"
import { ResetPassword } from "@/src/components/ResetPassword"

export const metadata = {
  title: "Reset your password | Petty Prophecies",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default function ResetPasswordPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-400 via-pink-500 to-red-500 flex items-center justify-center p-6">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl dark:bg-gray-800">
        <h1 className="mb-6 text-3xl font-bold text-gray-800 dark:text-white">Passive-Aggressive Tarot</h1>
        <Suspense fallback={<p role="status">Loading reset form…</p>}>
          <ResetPassword />
        </Suspense>
        <Link href="/" className="mt-6 inline-block text-indigo-700 underline dark:text-indigo-300">
          Back to login
        </Link>
      </section>
    </main>
  )
}

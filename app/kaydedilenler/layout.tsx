import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kültür Ajandam & Okuma Listem",
  robots: {
    index: false,
    follow: true,
  },
};

export default function BookmarksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

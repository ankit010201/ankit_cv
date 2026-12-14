import type { Metadata } from "next";

const title = "Ankit Agrawal — PersonalOS";
const description =
  "Ankit’s PersonalOS — engineering, music, films, videos and outdoor adventures.";

const ogImage = {
  url: "/ankit-cv.png",
  width: 862,
  height: 414,
  alt: "Ankit Agrawal",
  type: "image/png",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://ankitagrawal.com"),
  title,
  description,
  applicationName: "PersonalOS",
  authors: [{ name: "Ankit Agrawal", url: "https://ankitagrawal.com" }],
  creator: "Ankit Agrawal",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "PersonalOS",
    title,
    description,
    locale: "en_US",
    images: [ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    creator: "@Ankit010201",
    images: [ogImage],
  },
};

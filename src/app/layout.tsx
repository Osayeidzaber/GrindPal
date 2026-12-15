import { ErrorReporter } from "@/components/gp/error-reporter";
import { SmoothScroll } from "@/components/gp/smooth-scroll";
import "lenis/dist/lenis.css";
import type { Metadata } from "next";
import { Geist, Geist_Mono, Nunito } from "next/font/google";
import "./globals.css";
import "./(app)/app.css";
import "./(app)/kit.css";
import "./desk.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Wordmark font for the "grindpal" logo text
const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: "900",
});

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: "#0b0b0f" };

const SITE_URL = process.env.SITE_URL || "https://grindpal.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "GrindPal — Messy diary, Calm night.", template: "%s · GrindPal" },
  description: "Snap your school diary. Pal turns it into tonight's plan, keeps you focused, quizzes your weak spots, and shows parents totals only.",
  openGraph: {
    type: "website",
    siteName: "GrindPal",
    title: "GrindPal — Messy diary, Calm night.",
    description: "Snap your school diary. Pal turns it into tonight's plan, keeps you focused, and quizzes your weak spots.",
  },
  twitter: {
    card: "summary_large_image",
    title: "GrindPal — Messy diary, Calm night.",
    description: "Your smart study space: diary photo to tonight's plan, focus timer, practice tests, and progress.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${nunito.variable} h-full antialiased`}
    >
      <head>
        {/* Applies cached display prefs (gp-large/gp-contrast/gp-reduce) before first paint — mirrors gp/prefs.ts.
            Also flags the landing's first-visit preloader (html[data-intro], once per browser, never with reduced motion).
            Must stay a plain script in <head>: next/script beforeInteractive runs after paint, and a body script gets React's hoist warning. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var p=JSON.parse(localStorage.getItem("gp_prefs")||"null");if(p){var c=document.documentElement.classList;p[0]&&c.add("gp-large");p[1]&&c.add("gp-contrast");p[2]&&c.add("gp-reduce")}}catch(e){}try{var h=document.documentElement;if(location.pathname==="/"&&!localStorage.getItem("gp_intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!h.classList.contains("gp-reduce")){h.setAttribute("data-intro","");localStorage.setItem("gp_intro","1")}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col"><SmoothScroll /><ErrorReporter />{children}</body>
    </html>
  );
}

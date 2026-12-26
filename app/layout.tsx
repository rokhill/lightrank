import type { Metadata, Viewport } from "next";
import "@fontsource-variable/figtree";
import "@fontsource-variable/figtree/wght-italic.css";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { config } from "@/lib/config";

export const metadata: Metadata = {
  title: { default: config.appName, template: `%s | ${config.appName}` },
  description: "Your LCAI rank across Ethereum and Lightchain, and the trading cards your wallet has earned.",
  icons: { icon: "/brand/icon.png" },
};
export const viewport: Viewport = { themeColor: "#040922", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Shell appName={config.appName}>{children}</Shell></body></html>;
}

import { SuggestCard } from "@/components/SuggestCard";
export const metadata = { title: "Request cards" };
export default function IdeasPage() {
  return <div className="page"><h1>Request cards</h1><p className="sub nudge">Dream up a whole set, or just one card. The best ones could become real cards.</p><SuggestCard start="set" /></div>;
}

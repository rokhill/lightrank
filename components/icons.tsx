import type { ReactNode, SVGProps } from "react";
import type { Chain } from "@/lib/types";

const paths: Record<string, ReactNode> = {
  home: <path d="M3 11.2 12 3l9 8.2V21h-6v-6H9v6H3z" fill="currentColor" stroke="none" />,
  ranks: <path d="M5 20v-6M12 20V9M19 20V4" strokeWidth="3.4" />,
  supply: <><circle cx="12" cy="12" r="9" /><path d="M12 3v9l6.4 6.4" /></>,
  week: <><rect x="4" y="5.500" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10.500h16M8 16l2.500-2.500 2 2L16 13" /></>,
  activity: <path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4 4-4-4 4-4" />,
  binder: <><rect x="8" y="3" width="12" height="16" rx="2" /><path d="M5 6.5 3.6 18a2 2 0 0 0 1.8 2.2L15 21" /></>,
  jobs: <path d="M12 3v3m0 12v3M3 12h3m12 0h3M7 7h10v10H7zM10.5 10.5h3v3h-3z" />,
  settings: <><circle cx="12" cy="12" r="6.6" /><circle cx="12" cy="12" r="2.5" /><circle cx="12" cy="12" r="8.6" strokeWidth="2.8" strokeDasharray="3.38 3.375" strokeLinecap="butt" /></>,
  bell: <path d="M6 10a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10m4 10a2.2 2.2 0 0 0 4 0" />,
  plus: <path d="M12 5v14M5 12h14" />, back: <path d="M20 12H4m7-7-7 7 7 7" />, right: <path d="m9 5 7 7-7 7" />, down: <path d="m6 9 6 6 6-6" />,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4V4h11v1" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor" stroke="none" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" strokeWidth="2.4" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />, more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.2" />,
  link: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  wallet: <><path d="M3 8a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="currentColor" stroke="none" /><path d="m6 6 9-3 1 3" fill="currentColor" stroke="none" /><circle cx="16.5" cy="13" r="1.5" fill="#4b28b8" stroke="none" /></>,
  spark: <path d="M12 2c.9 6 3.5 9 10 10-6.500 1-9.100 4-10 10-.9-6-3.500-9-10-10 6.500-1 9.100-4 10-10" fill="currentColor" stroke="none" />,
};
export function Icon({ name, size = 22, ...p }: { name: keyof typeof paths | string; size?: number } & SVGProps<SVGSVGElement>) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>{paths[name]}</svg>;
}
export function ChainIcon({ chain, size = 38 }: { chain: Chain; size?: number }) {
  return chain === "eth" ? (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="Ethereum"><circle cx="20" cy="20" r="20" fill="#5747e6" /><path d="m20 6-8.500 14.200L20 25z" fill="#c9cdfb" /><path d="m20 6 8.500 14.200L20 25z" fill="#fff" /><path d="M11.500 22.300 20 34v-6.700z" fill="#c9cdfb" /><path d="M28.500 22.300 20 34v-6.700z" fill="#fff" /></svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label="Lightchain"><path d="M20 2.500 35 11v18L20 37.500 5 29V11z" fill="#081a33" stroke="#1fd8f4" strokeWidth="3.600" strokeLinejoin="round" /><path d="M22.500 10 13 22h6l-2 8.500L27 18h-6z" fill="#fff" /></svg>
  );
}
export const Chains = ({ chains, size = 38 }: { chains: Chain[]; size?: number }) => (
  <span className="chains" style={{ height: size }}>{chains.length ? chains.map((c) => <ChainIcon key={c} chain={c} size={chains.length > 1 ? Math.round(size * 0.82) : size} />) : <span className="nochain" style={{ width: size, height: size }} />}</span>
);

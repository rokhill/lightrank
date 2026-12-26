"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useApp } from "@/components/Shell";
import { useSaved } from "@/components/store";

export default function Binder() {
  const { tracked, openForm } = useApp();
  const saved = useSaved(), router = useRouter();
  const go = saved.mine ?? saved.wallets[0]?.address;
  useEffect(() => { if (go) router.replace(`/binder/${go}`); }, [go, router]);
  if (go) return null;
  return <div className="page"><h1>Card Binder</h1><p className="empty box">Every wallet has a binder. Add one to open it. {tracked.length ? "" : ""}<button className="textbtn" onClick={() => openForm()}>Add wallet</button></p></div>;
}

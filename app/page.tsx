"use client";
import dynamic from "next/dynamic";

const WealthPath = dynamic(() => import("../components/WealthPath"), {
  ssr: false,
  loading: () => (
    <div style={{
      minHeight: "100vh",
      background: "#080C14",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      color: "#64748B",
      fontFamily: "system-ui, sans-serif",
    }}>
      Loading WealthPath...
    </div>
  ),
});

export default function Home() {
  return <WealthPath />;
}
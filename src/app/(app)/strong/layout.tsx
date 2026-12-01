import React from "react";
import type { Metadata } from "next";
import { StrongProvider } from "@/components/strong/StrongProvider";
import { StrongShellChrome } from "@/components/strong/StrongSubnav";

export const metadata: Metadata = {
  title: "HOARD / STRONG — 8-Week Home Strength Workbench",
  description:
    "Multi-route 8-week home strength training logbook, exercise encyclopedia, bonus circuit builder, and guided workout timer.",
};

export default function StrongLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <StrongProvider>
      <StrongShellChrome>{children}</StrongShellChrome>
    </StrongProvider>
  );
}

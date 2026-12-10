"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import SpecularButton from "@/components/rb/SpecularButton";
import Heatwave from "@/components/rb/Heatwave";
import AnimatedContent from "@/components/rb/AnimatedContent";

/** Hero call to action: mint glass button with a moving light edge. */
export function SpecularCta({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <SpecularButton size="lg" radius={999} tint="#a6e3d3" tintOpacity={0.95} textColor="#15101b" baseColor="#a6e3d3" lineColor="#ffffff" glow={0.5} intensity={0.8} idleIntensity={0.35} onClick={() => router.push(href)}>
      {children}
    </SpecularButton>
  );
}

/** Slow purple + hot-pink heat shimmer behind the hero demo; sits under the content. */
export function StageHeat() {
  return (
    <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none" }}>
      <Heatwave colors={["#2a0a5e", "#5003C0", "#8E1EA2", "#c81e78"]} backgroundColor="transparent" source="bottom" speed={0.42} opacity={0.62} heat={0.65} grain={0} mouseInteraction={false} />
    </div>
  );
}

/** Rises in as it scrolls into view (once). */
export function Appear({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <AnimatedContent className={className} distance={40} duration={0.7} delay={delay} blur={6} initialOpacity={0} threshold={0.15} once>
      {children}
    </AnimatedContent>
  );
}

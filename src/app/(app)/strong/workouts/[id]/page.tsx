import { notFound } from "next/navigation";
import { WorkoutDetailClient } from "@/components/strong/WorkoutDetailClient";

const VALID_IDS = new Set(["a", "b", "warmup", "cooldown"]);

export function generateStaticParams() {
  return [{ id: "a" }, { id: "b" }, { id: "warmup" }, { id: "cooldown" }];
}

export default async function StrongWorkoutDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!VALID_IDS.has(id.toLowerCase())) {
    notFound();
  }
  return <WorkoutDetailClient id={id} />;
}

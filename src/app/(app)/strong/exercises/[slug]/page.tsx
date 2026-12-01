import { notFound } from "next/navigation";
import {
  ALL_UNIFIED_EXERCISES,
  getExerciseBySlugOrId,
} from "@/lib/strong/data";
import { ExerciseDetailClient } from "@/components/strong/ExerciseDetailClient";

export function generateStaticParams() {
  return ALL_UNIFIED_EXERCISES.map((item) => ({ slug: item.slug }));
}

export default async function StrongExerciseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getExerciseBySlugOrId(slug);
  if (!item) {
    notFound();
  }
  return <ExerciseDetailClient slug={slug} />;
}

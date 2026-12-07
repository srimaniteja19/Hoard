import { redirect } from "next/navigation";
import { requireUserId, AuthError } from "@/lib/session";
import { getHomeBento } from "@/lib/home/bentoQueries";
import { getOmniWeeklyGazette } from "@/lib/gazette/omniGazette";
import { HomeBento } from "@/components/home/HomeBento";
import { AppPage } from "@/components/chrome/AppPage";
import "@/styles/home.css";

export default async function HomePage() {
  let userId: string;
  try {
    userId = await requireUserId();
  } catch (e) {
    if (e instanceof AuthError) redirect("/login");
    throw e;
  }

  const [bento, gazette] = await Promise.all([
    getHomeBento(userId),
    getOmniWeeklyGazette(userId),
  ]);

  return (
    <AppPage width="full">
      <HomeBento initialData={bento} gazette={gazette} />
    </AppPage>
  );
}

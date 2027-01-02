import type { Metadata } from "next";
import Link from "next/link";
import { AccountPanel } from "@/components/community/AccountPanel";
import { Reviews } from "@/components/community/Reviews";
import { archive } from "@/lib/archive";

export const metadata: Metadata = {
  title: "Community",
  description: "Member reviews and scene threads. Picture and sound stay separate, and spoilers stay closed.",
};

export default function CommunityPage() {
  const { titles } = archive();
  const filmTitles = Object.fromEntries([...titles].sort((a, b) => a.title.localeCompare(b.title)).map((t) => [t.titleId, t.title]));
  return (
    <div className="wrap">
      <header className="page-head">
        <p className="eyebrow">Community</p>
        <h1>Reviews from people who went</h1>
        <p>
          Picture and sound are judged separately, and a row is only a zone. Scene threads for each film live on its{" "}
          <Link href="/films">archive page</Link>, and stay closed until you open them. Photos are limited to your own
          lobby or marquee shots, with location data removed.
        </p>
      </header>
      <div style={{ marginBottom: "1.5rem" }}>
        <AccountPanel />
      </div>
      <Reviews filmTitles={filmTitles} />
    </div>
  );
}

import type { Metadata } from "next";
import { FILM_SEAL_TOOLTIP, HALL_SEAL_TOOLTIP } from "@/components/Badges";
import { archive, summary } from "@/lib/archive";

export const metadata: Metadata = {
  title: "How it works",
  description: "Where the log comes from, what is left out, and how hall specs are handled.",
};

export default function HowItWorksPage() {
  const { screenings, generatedAt } = archive();
  const t = summary(screenings);
  return (
    <div className="wrap">
      <header className="page-head">
        <p className="eyebrow">How it works</p>
        <h1>What this site knows, and how</h1>
      </header>
      <div className="prose">
        <h2>The log</h2>
        <p>
          The record is a file in Git, <code>data/screenings.public.json</code>, last built on {generatedAt}. It holds{" "}
          {t.screenings} visits: {t.confirmed} confirmed by a booking email, paper ticket, kiosk receipt, SMS or M-ticket,
          and {t.claimed} claimed from a written log or a shared link. Both count, and each visit shows which it is. A
          planned visit is never counted.
        </p>
        <p>
          Each visit keeps only the film, hall, date, format as shown, language, row zone, separate picture and sound
          verdicts, and the evidence. Times, prices, seats, companions and booking details are never recorded
          here. Tickets are redrawn as stubs, and no scan or photo of a ticket is shown.
        </p>

        <h2>Seals</h2>
        <ul>
          <li>
            <strong>#ECEOApproved</strong> appears on a film watched two or more times. {FILM_SEAL_TOOLTIP}
          </li>
          <li>
            <strong>#ECEOApprovedHall</strong> appears on a hall visited two or more times. {HALL_SEAL_TOOLTIP}
          </li>
          <li>
            ECEO stands for Executive Cinema Experience Officer. Seals are counted from the visits each time the site is
            built. For other members, the same idea is called <em>Went Back</em> for a film and <em>Regular</em> for a
            hall.
          </li>
        </ul>

        <h2>Hall specs</h2>
        <p>
          Sizes come from published sources, mostly bada-screen. A published figure is never overwritten or averaged. When
          two sources disagree, both are shown with their source and the date checked. A hall with no published width is
          marked width unverified and is not drawn to scale. Anyone can challenge a spec with a source; a challenge sits
          beside the published figure until it is reviewed.
        </p>

        <h2>Community</h2>
        <p>
          Reviews, scene threads and spec challenges need the community database. Until it is connected, those parts say
          so plainly and show no posts. Members can never mark themselves as the founder, verify a spec, or approve their
          own uploads.
        </p>
      </div>
    </div>
  );
}

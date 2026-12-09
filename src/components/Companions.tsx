import Link from "next/link";
import { getPlantById, type Plant } from "@/data/plants";
import { pairNote } from "@/lib/companions";
import VeggieIcon from "@/components/VeggieIcon";

interface CompanionsProps {
  plant: Plant;
  /** Current zone, preserved on companion links so users keep their context. */
  zone: number | null;
}

/** Resolve companion ids to plants, dropping any unknown ids. */
function resolve(ids: string[]): Plant[] {
  return ids
    .map((id) => getPlantById(id))
    .filter((p): p is Plant => p !== undefined);
}

interface CompanionListProps {
  heading: string;
  kind: "friend" | "foe";
  describedBy: string;
  emptyText: string;
  companions: Plant[];
  zone: number | null;
  /** The plant whose page this is — used to look up pair reasons. */
  sourceId: string;
}

function CompanionList({
  heading,
  kind,
  describedBy,
  emptyText,
  companions,
  zone,
  sourceId,
}: CompanionListProps) {
  const friend = kind === "friend";
  return (
    <div
      className={`rounded-xl border p-4 ${
        friend
          ? "border-friend/35 bg-friend/[0.06]"
          : "border-foe/55 bg-foe/[0.1]"
      }`}
    >
      <h3
        id={describedBy}
        className={`flex items-center gap-2 text-lg ${friend ? "text-friend" : "text-coleus-soft"}`}
      >
        <span aria-hidden="true" className={friend ? "gg-bed-swatch-friend" : "gg-bed-swatch-foe"} />
        {heading}
      </h3>
      {companions.length === 0 ? (
        <p className="mt-3 text-sm text-text-muted">{emptyText}</p>
      ) : (
        <ul
          aria-labelledby={describedBy}
          className="mt-3 flex flex-wrap gap-2"
        >
          {companions.map((c) => {
            const href =
              zone != null
                ? `/plant/${c.id}?zone=${zone}`
                : `/plant/${c.id}`;
            const why = pairNote(sourceId, c.id);
            return (
              <li key={c.id}>
                <Link
                  href={href}
                  title={why ?? undefined}
                  className={`flex items-center gap-1.5 rounded-full border bg-surface-sunken px-3 py-1.5 text-sm no-underline transition-colors hover:bg-surface-raised ${
                    friend
                      ? "border-friend/40 text-text hover:border-friend/70"
                      : "border-foe/50 text-text hover:border-foe/80"
                  }`}
                >
                  <span aria-hidden="true">
                    <VeggieIcon emoji={c.emoji} name={c.name} size={22} />
                  </span>
                  {c.name}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * "Companion planting" section — two lists of nearby-friendly and keep-apart
 * plants, each rendered as a chip linking to that companion's detail page
 * (preserving the current zone). Empty lists are handled gracefully.
 */
export default function Companions({ plant, zone }: CompanionsProps) {
  const friends = resolve(plant.companions.friends);
  const foes = resolve(plant.companions.foes);

  return (
    <section className="mt-8" aria-labelledby="companions-heading">
      <h2 id="companions-heading" className="text-2xl">
        Companion planting
      </h2>
      <p className="mt-1 text-sm text-text-muted">
        Good neighbors help {plant.name} thrive. Others are best kept apart.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CompanionList
          heading="Good neighbors"
          kind="friend"
          describedBy="companions-friends-heading"
          emptyText={`No standout friends recorded for ${plant.name} — it plays well with most things.`}
          companions={friends}
          zone={zone}
          sourceId={plant.id}
        />
        <CompanionList
          heading="Keep apart"
          kind="foe"
          describedBy="companions-foes-heading"
          emptyText={`No known foes for ${plant.name} — plant it wherever you like.`}
          companions={foes}
          zone={zone}
          sourceId={plant.id}
        />
      </div>
    </section>
  );
}

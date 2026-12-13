import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllCities } from "@/lib/data/cities";
import { getAdminAuthorsList } from "@/lib/data/admin-columns";
import { getAdminEventBySlug } from "@/lib/data/admin-events";
import { getArtistCardSettings } from "@/lib/data/site-settings";
import { EventForm } from "@/components/admin/event-form";
import { updateEvent, deleteEvent } from "@/lib/actions/events";

export const metadata: Metadata = {
  title: "Etkinliği Düzenle",
};

export const maxDuration = 60;

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function EditEventPage({ params }: Props) {
  const { slug } = await params;
  const [event, cities, artistCardSettings, { authors }] = await Promise.all([
    getAdminEventBySlug(slug),
    getAllCities(),
    getArtistCardSettings(),
    getAdminAuthorsList(),
  ]);

  if (!event) notFound();

  const boundUpdate = updateEvent.bind(null, event.slug);
  const boundDelete = deleteEvent.bind(null, event.id);

  return (
    <EventForm
      action={boundUpdate}
      deleteAction={boundDelete}
      cities={cities.map((c) => ({ slug: c.slug, name: c.name }))}
      authors={authors}
      currentSlug={event.slug}
      defaultValues={event}
      globalShowArtistInfoCards={artistCardSettings.showArtistInfoCards}
    />
  );
}

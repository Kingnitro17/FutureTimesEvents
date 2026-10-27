"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEvents } from "@/lib/useEvents";
const EventsMap = dynamic(() => import("./EventsMap"), {
  ssr: false,
  loading: () => (
    <p className="p-5" role="status">
      Loading venue map…
    </p>
  ),
});
export default function EventVenueMap({
  eventId,
  latitude,
  longitude,
}: {
  eventId: string;
  latitude: number;
  longitude: number;
}) {
  const { events, loading, error } = useEvents();
  if (loading)
    return (
      <p className="p-5" role="status">
        Loading venue map…
      </p>
    );
  if (error)
    return (
      <p className="p-5">
        The map couldn’t be loaded.{" "}
        <Link href={`/map?event=${eventId}`}>Retry on the event map</Link>
      </p>
    );
  return (
    <EventsMap
      selectedEventId={eventId}
      events={events.filter((event) => event.id === eventId)}
      defaultCenter={[latitude, longitude]}
      defaultZoom={14}
      title=""
      subtitle=""
      heightClass="h-[320px] sm:h-[420px]"
    />
  );
}

import Home from "~/app/page";

export default async function ViewBookingPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;

  return <Home bookingId={bookingId} />;
}

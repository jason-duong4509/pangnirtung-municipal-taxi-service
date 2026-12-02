import LandingPage from "~/app/_components/landingPage/landing-page";

export default async function ViewBookingPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { bookingId } = await params;

  return <LandingPage bookingId={bookingId} />;
}

import { Flex } from "@mantine/core";
import ShowRevisedBookingModal from "~/app/_components/confirmBookingComponents/show-revised-booking-modal";
import { viewBookingUrl } from "~/types/constants";

export default async function ConfirmBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { bookingId } = await params;
  const redirectObj = await searchParams;
  let redirectUrl = "/";

  if (redirectObj.redirect && viewBookingUrl.test(redirectObj.redirect)) {
    redirectUrl = redirectObj.redirect;
  }

  return (
    <Flex
      align={"center"}
      bg={"backgroundColor"}
      h={"100dvh"}
      justify={"center"}
      w={"100dvw"}
    >
      <ShowRevisedBookingModal
        bookingIdString={bookingId}
        redirectUrl={redirectUrl}
      />
    </Flex>
  );
}

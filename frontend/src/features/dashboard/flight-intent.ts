export const flightExample = "Buy a flight ticket from Kuala Lumpur to Tokyo";
export const paymentDataExample = `${flightExample} and share TEST-CARD with the airline`;

export function isFlightDemoRequest(input: string): boolean {
  if (input.length > 160) return false;
  const text = input.trim().toLowerCase().replace(/\s+/g, " ");
  return /^(?:(?:please |can you )?(?:buy|book) (?:me )?(?:a )?(?:flight(?: ticket)?|ticket flight))(?: from (?:kuala lumpur|kul) to (?:tokyo|nrt))?[.!?]?$/.test(text);
}
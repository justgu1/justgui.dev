import { getDb } from "../client";
import { consentEvents } from "../schema";

export async function recordConsent(input: {
  visitorId: string;
  analyticsGranted: boolean;
  adGranted: boolean;
}): Promise<void> {
  await getDb().insert(consentEvents).values(input);
}

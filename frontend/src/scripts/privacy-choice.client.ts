import {
  grantAnalyticsConsent,
  revokeAnalyticsConsent,
  setAnalyticsConsentCookie,
} from "../utils/consent";

const root = document.querySelector<HTMLElement>("[data-privacy-choice]");
const status = root?.querySelector<HTMLElement>("[data-choice-status]");

async function choose(granted: boolean): Promise<void> {
  setAnalyticsConsentCookie(granted);
  if (granted) {
    grantAnalyticsConsent();
  } else {
    revokeAnalyticsConsent();
  }
  await fetch("/api/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ analyticsGranted: granted }),
  }).catch(() => {});
  if (status && root) {
    status.textContent =
      (granted ? root.dataset.accepted : root.dataset.refused) ?? "";
  }
}

root?.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLElement>(
    "[data-choice]"
  );
  if (button) void choose(button.dataset.choice === "accept");
});

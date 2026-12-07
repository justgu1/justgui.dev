import { trackEvent } from "../utils/analytics";

function getLangFromPath(): string {
  const segment = window.location.pathname.split("/").filter(Boolean)[0];
  return segment === "pt" || segment === "es" ? segment : "en";
}

function readFormMessages(form: HTMLFormElement) {
  return {
    success:
      form.dataset.success ?? "Thanks! Your message was sent successfully.",
    error:
      form.dataset.error ?? "Could not send your message. Try again later.",
    validation:
      form.dataset.validation ??
      "Please fill in all fields with valid information.",
    unavailable:
      form.dataset.unavailable ?? "Contact form is temporarily unavailable.",
    sending: form.dataset.sending ?? "Sending…",
    submitLabel:
      form.querySelector<HTMLButtonElement>(".contact-submit")?.textContent ??
      "Send",
    messageMax: Number(form.dataset.messageMax ?? "512"),
    messageCounterTemplate: form.dataset.messageCounter ?? "{current} / {max}",
  };
}

function formatCounter(template: string, current: number, max: number): string {
  return template
    .replace("{current}", String(current))
    .replace("{max}", String(max));
}

function setFormState(
  form: HTMLFormElement,
  state: "idle" | "loading" | "success" | "error"
): void {
  form.dataset.state = state;
  form.setAttribute("aria-busy", state === "loading" ? "true" : "false");
}

function setFieldsDisabled(form: HTMLFormElement, disabled: boolean): void {
  form
    .querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >("input, textarea, button")
    .forEach((el) => {
      el.disabled = disabled;
    });
}

function setNotice(
  notice: HTMLElement | null,
  message: string,
  variant: "neutral" | "success" | "error"
): void {
  if (!notice) return;
  notice.textContent = message;
  notice.classList.remove(
    "contact-form-notice--success",
    "contact-form-notice--error"
  );
  if (variant === "success") {
    notice.classList.add("contact-form-notice--success");
    notice.setAttribute("role", "status");
  } else if (variant === "error") {
    notice.classList.add("contact-form-notice--error");
    notice.setAttribute("role", "alert");
  } else {
    notice.setAttribute("role", "status");
  }
}

function updateMessageCounter(
  form: HTMLFormElement,
  counter: HTMLElement | null,
  template: string,
  max: number
): void {
  if (!counter) return;
  const messageField = form.querySelector<HTMLTextAreaElement>(
    "#contact-form-message"
  );
  const current = messageField?.value.length ?? 0;
  counter.textContent = formatCounter(template, current, max);
  counter.classList.toggle("form-hint--limit", current >= max);
}

type ContactFields = {
  name: string;
  email: string;
  message: string;
  hp_ref: string;
};

type ContactUi = {
  form: HTMLFormElement;
  messages: ReturnType<typeof readFormMessages>;
  notice: HTMLElement | null;
  submit: HTMLButtonElement | null;
  defaultSubmitLabel: string;
  syncCounter: () => void;
};

function readFields(form: HTMLFormElement): ContactFields {
  const data = new FormData(form);
  const read = (key: string) => String(data.get(key) ?? "").trim();
  return {
    name: read("name"),
    email: read("email"),
    message: read("message"),
    hp_ref: read("hp_ref"),
  };
}

function isValidFields(fields: ContactFields, messageMax: number): boolean {
  const limits: [string, number][] = [
    [fields.name, 128],
    [fields.email, 128],
    [fields.message, messageMax],
  ];
  return limits.every(([value, max]) => value !== "" && !(value.length > max));
}

async function postContact(
  fields: ContactFields
): Promise<{ ok: boolean; message: string | undefined }> {
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Lang": getLangFromPath(),
      },
      body: JSON.stringify(fields),
    });
    const payload = (await response.json()) as { message?: string };
    return { ok: response.ok, message: payload.message };
  } catch {
    return { ok: false, message: undefined };
  }
}

function setSending(ui: ContactUi, sending: boolean): void {
  setFieldsDisabled(ui.form, sending);
  if (!ui.submit) return;
  ui.submit.textContent = sending ? ui.messages.sending : ui.defaultSubmitLabel;
}

async function submitContact(ui: ContactUi): Promise<void> {
  const { form, messages, notice } = ui;
  const fields = readFields(form);

  if (!isValidFields(fields, messages.messageMax)) {
    setFormState(form, "error");
    setNotice(notice, messages.validation, "error");
    return;
  }

  setFormState(form, "loading");
  setSending(ui, true);
  setNotice(notice, "", "neutral");

  const result = await postContact(fields);
  const state = result.ok ? "success" : "error";
  setFormState(form, state);
  setNotice(notice, result.message ?? messages[state], state);

  if (result.ok) {
    trackEvent("form_submit", { location: "contact" });
    form.reset();
    ui.syncCounter();
  }
  setSending(ui, false);
}

function initContactForm(): void {
  const form = document.querySelector<HTMLFormElement>("#contact-form");
  if (!form) return;

  const messages = readFormMessages(form);
  const counter = form.querySelector<HTMLElement>("[data-message-counter]");
  const submit = form.querySelector<HTMLButtonElement>(".contact-submit");
  const messageField = form.querySelector<HTMLTextAreaElement>(
    "#contact-form-message"
  );

  const ui: ContactUi = {
    form,
    messages,
    notice: form.querySelector<HTMLElement>(".contact-form-notice"),
    submit,
    defaultSubmitLabel: submit?.textContent ?? messages.submitLabel,
    syncCounter: () => {
      updateMessageCounter(
        form,
        counter,
        messages.messageCounterTemplate,
        messages.messageMax
      );
    },
  };

  messageField?.addEventListener("input", ui.syncCounter);
  ui.syncCounter();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitContact(ui);
  });
}

initContactForm();

// O formulário aceita o que a pessoa digitar; o texto é tratado aqui antes de
// ser gravado ou colocado num e-mail.

const PARTICLES = new Set(
  "da de do das dos e del la las los van von y".split(" ")
);

function capitalize(word: string, index: number): string {
  if (index > 0 && PARTICLES.has(word)) return word;
  return word.replace(
    /(^|['’-])(\p{L})/gu,
    (_, before: string, letter: string) => before + letter.toLocaleUpperCase()
  );
}

// só mexe em quem digitou tudo em minúsculas ou maiúsculas: "McDonald" fica
function formatCase(name: string): string {
  const lower = name.toLocaleLowerCase();
  const upper = name.toLocaleUpperCase();
  if (name !== lower && name !== upper) return name;
  return lower.split(" ").map(capitalize).join(" ");
}

const invisible = /[\p{Cc}\p{Cf}]/gu;

export function normalizeName(raw: string): string {
  const clean = raw
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .replace(invisible, "")
    .replace(/[<>]/g, "")
    // desfaz endereços, para o e-mail não levar link clicável
    .replace(/[@:/\\]+/g, " ")
    .replace(/\.(?=[\p{L}\p{N}]{2})/gu, ". ")
    .replace(/ +/g, " ")
    .trim();
  return formatCase(clean);
}

export function normalizeMessage(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(invisible, (char) => (char === "\n" || char === "\t" ? char : ""))
    .trim();
}

export function normalizeEmail(raw: string): string {
  const value = raw.trim();
  const at = value.lastIndexOf("@");
  return value.slice(0, at + 1) + value.slice(at + 1).toLowerCase();
}

const localPart = /^[^\s@,;:<>()[\]"\\]+$/;
const domainName =
  /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+(?:\p{L}{2,}|xn--[a-z0-9-]+)$/iu;

// um endereço só: nada que um cliente de e-mail leia como lista
export function isValidEmail(value: string): boolean {
  const [local = "", domain = "", ...rest] = value.split("@");
  return (
    rest.length === 0 &&
    localPart.test(local) &&
    !/^\.|\.$|\.\./.test(local) &&
    domainName.test(domain)
  );
}

import { createHash } from "node:crypto";

function getIpSalt(): string {
  return process.env.VISITOR_IP_SALT?.trim() ?? "justgui-dev-salt";
}

export function hashIp(ip: string): string {
  return createHash("sha256").update(`${getIpSalt()}:${ip}`).digest("hex");
}

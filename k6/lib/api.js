// Funções compartilhadas pelos cenários. Só usam módulos nativos do k6.
import http from 'k6/http';

export const BASE_URL = (__ENV.BASE_URL || 'http://127.0.0.1:4321').replace(/\/+$/, '');
export const LANGS = ['pt', 'en', 'es'];

// Cabeçalhos extras (ex.: Cloudflare Access ao testar o homolog de fora do cluster).
const EXTRA = {};
if (__ENV.CF_ACCESS_CLIENT_ID) {
  EXTRA['CF-Access-Client-Id'] = __ENV.CF_ACCESS_CLIENT_ID;
  EXTRA['CF-Access-Client-Secret'] = __ENV.CF_ACCESS_CLIENT_SECRET || '';
}

// Em stack local o limite de requisições é por IP (cabeçalho cf-connecting-ip): cada visitante simulado usa um IP
// próprio (SEND_IP=sim), senão o teste mede o rate limit em vez da capacidade. Atrás da Cloudflare (homologação) o
// cabeçalho é recusado com 403 (erro 1000): não se envia.
const SEND_IP = __ENV.SEND_IP === 'sim';
// Visitante simulado por segredo (LOAD_TEST_TOKEN, o mesmo do app na homologação): funciona atrás da Cloudflare.
const LOAD_TEST_TOKEN = __ENV.LOAD_TEST_TOKEN || '';

export function visitorIp() {
  const n = Math.floor(Math.random() * 0xffffff);
  return `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}

export function params(name, ip, extra) {
  return Object.assign(
    { headers: Object.assign(SEND_IP ? { 'cf-connecting-ip': ip } : {}, LOAD_TEST_TOKEN ? { 'x-load-test': LOAD_TEST_TOKEN, 'x-load-test-visitor': ip } : {}, EXTRA, (extra && extra.headers) || {}), tags: { name } },
    extra && extra.redirects !== undefined ? { redirects: extra.redirects } : {},
  );
}

// 2xx e os 4xx/5xx que o contrato prevê não contam como falha em http_req_failed.
export function useContractStatuses() {
  http.setResponseCallback(http.expectedStatuses({ min: 200, max: 399 }, 503));
}

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

let reported = 0;
// Primeiras respostas inesperadas no log do k6: sem isso só se sabe que falhou, não por quê.
export function note(name, res, ok) {
  if (!ok && reported < 5) {
    reported++;
    console.error(`FALHA ${name} status=${res.status} location=${res.headers.Location || '-'} corpo=${String(res.body).slice(0, 160).replace(/\s+/g, ' ')}`);
  }
}

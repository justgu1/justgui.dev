// Carga crescente sobre o que um visitante faz: páginas, rotas técnicas e o formulário de contato.
// Perfis (PROFILE): ci (padrão, curto, reprova por limite), stress (acha o ponto de quebra, só observa).
//   BASE_URL=http://127.0.0.1:4321 k6 run k6/load.js
import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';
import { BASE_URL, LANGS, note, params, pick, useContractStatuses, visitorIp } from './lib/api.js';

const PROFILE = __ENV.PROFILE || 'ci';
// CONTATO=nao: sem o POST de contato (na homologação todo o tráfego sai de um IP e o limite do formulário daria 429)
const CONTATO = __ENV.CONTATO !== 'nao';
const contatos = new Counter('contatos_enviados');

const PROFILES = {
  ci: {
    startRate: 5,
    maxVUs: 100,
    stages: [
      { target: 30, duration: '20s' },
      { target: 30, duration: '30s' },
      { target: 60, duration: '20s' },
      { target: 0, duration: '5s' },
    ],
    thresholds: {
      http_req_failed: ['rate<0.01'],
      'http_req_duration{name:GET /:lang}': ['p(95)<500'],
      'http_req_duration{name:GET /ready}': ['p(95)<200'],
      checks: ['rate>0.99'],
    },
  },
  stress: {
    startRate: 20,
    maxVUs: 1000,
    stages: [
      { target: 100, duration: '1m' },
      { target: 200, duration: '1m' },
      { target: 400, duration: '1m' },
      { target: 800, duration: '1m' },
      { target: 0, duration: '20s' },
    ],
    // observacional: o ponto de quebra aparece no resumo, não reprova
    thresholds: {},
  },
};
const cfg = PROFILES[PROFILE] || PROFILES.ci;

export const options = {
  scenarios: {
    carga: {
      executor: 'ramping-arrival-rate',
      startRate: cfg.startRate,
      timeUnit: '1s',
      preAllocatedVUs: 20,
      maxVUs: cfg.maxVUs,
      stages: cfg.stages,
    },
  },
  thresholds: cfg.thresholds,
  summaryTrendStats: ['avg', 'p(50)', 'p(95)', 'p(99)', 'max'],
};

useContractStatuses();

export default function () {
  const ip = visitorIp();
  const lang = pick(LANGS);
  const roll = Math.random();

  if (roll < 0.6) {
    const res = http.get(`${BASE_URL}/${lang}`, params('GET /:lang', ip));
    check(res, { 'página 200': (r) => r.status === 200 });
    note('GET /:lang', res, res.status === 200);
  } else if (roll < 0.75) {
    const res = http.get(`${BASE_URL}/${lang}/privacy`, params('GET /:lang/privacy', ip));
    check(res, { 'privacidade 200': (r) => r.status === 200 });
    note('GET /:lang/privacy', res, res.status === 200);
  } else if (roll < 0.85) {
    const res = http.get(`${BASE_URL}/ready`, params('GET /ready', ip));
    check(res, { 'ready 200': (r) => r.status === 200 });
    note('GET /ready', res, res.status === 200);
  } else if (roll < 0.9) {
    const res = http.get(`${BASE_URL}/robots.txt`, params('GET /robots.txt', ip));
    check(res, { 'robots 200': (r) => r.status === 200 });
  } else if (CONTATO) {
    // campo armadilha (hp_ref) preenchido: o app descarta sem enviar e-mail (200, ou 503 sem SMTP configurado)
    const body = JSON.stringify({ name: 'Carga', email: 'carga@example.com', message: 'teste de carga', hp_ref: 'robo' });
    const res = http.post(`${BASE_URL}/api/contact`, body, params('POST /api/contact', ip, { headers: { 'Content-Type': 'application/json' } }));
    check(res, { 'contato descartado (200) ou indisponível sem SMTP (503)': (r) => [200, 503].includes(r.status) });
    if (res.status === 200) contatos.add(1);
  } else {
    http.get(`${BASE_URL}/robots.txt`, params('GET /robots.txt', ip));
  }
}

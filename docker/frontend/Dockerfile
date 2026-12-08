FROM node:22-alpine AS base
WORKDIR /var/www/frontend
ENV ASTRO_TELEMETRY_DISABLED=1

FROM base AS manifests
COPY ./frontend/package.json ./frontend/yarn.lock ./

FROM manifests AS deps
RUN yarn install --frozen-lockfile

FROM manifests AS prod-deps
RUN yarn install --frozen-lockfile --production && yarn cache clean

# usado pelo docker-compose no desenvolvimento
FROM deps AS dev
COPY ./frontend .
# Vite envDir aponta para /var/www (ver astro.config.mjs)
COPY .env.example /var/www/.env
COPY --chmod=755 docker/frontend/entrypoint.sh /usr/local/bin/entrypoint
EXPOSE 4321
ENTRYPOINT ["entrypoint"]
CMD ["yarn", "dev", "--host", "0.0.0.0", "--port", "4321"]

FROM base AS public-env
ARG PUBLIC_APP_ENV=local
ARG PUBLIC_SITE_URL=http://localhost:8010
ARG PUBLIC_LINKEDIN_URL=https://www.linkedin.com/in/justgui
ARG PUBLIC_GITHUB_URL=https://github.com/justgu1
ARG PUBLIC_INSTAGRAM_URL=https://www.instagram.com/just.guis
ARG PUBLIC_CV_URL=/cv/GuilhermeSantos-Curriculo-2026.pdf
ENV PUBLIC_APP_ENV=$PUBLIC_APP_ENV \
    PUBLIC_SITE_URL=$PUBLIC_SITE_URL \
    PUBLIC_LINKEDIN_URL=$PUBLIC_LINKEDIN_URL \
    PUBLIC_GITHUB_URL=$PUBLIC_GITHUB_URL \
    PUBLIC_INSTAGRAM_URL=$PUBLIC_INSTAGRAM_URL \
    PUBLIC_CV_URL=$PUBLIC_CV_URL

FROM public-env AS build
COPY --from=deps /var/www/frontend/node_modules ./node_modules
COPY ./frontend .
COPY .env.example /var/www/.env
RUN yarn build

# último estágio: é o que a publicação gera
FROM public-env AS runtime
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY --from=prod-deps /var/www/frontend/node_modules ./node_modules
COPY --from=build /var/www/frontend/dist ./dist
COPY ./frontend/package.json ./
COPY ./frontend/drizzle ./drizzle
# o currículo é entregue por rota, para ter limite e cache controlado
COPY ./frontend/cv ./cv
COPY ./frontend/scripts/migrate.mjs ./scripts/
# carregada antes do servidor; sem destino configurado, não faz nada
COPY ./frontend/telemetry ./telemetry
COPY --chmod=755 docker/frontend/entrypoint.sh /usr/local/bin/entrypoint
# commit que gerou a imagem, igual em todo ambiente que a roda (rota /version)
ARG GIT_SHA=dev
ENV GIT_SHA=$GIT_SHA
EXPOSE 4321
# aplica as migrations antes do servidor (docs/adr/0001)
ENTRYPOINT ["entrypoint"]
CMD ["node", "--import", "./telemetry/register.mjs", "./dist/server/entry.mjs"]

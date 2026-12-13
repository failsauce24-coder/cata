# Hosting

This document tells you why and how to put Cata on a server. You do not need a server to use Cata:
[usecata.app](https://usecata.app) is a hosted copy, and `pnpm dev` runs Cata on your own computer. See
the [quick start](../README.md#quick-start).

## Why host Cata

The browser communicates with the amp directly, over USB. The server never touches the amp, the presets
or the library. It does only two things:

- It sends the files of the page.
- When you start a remote, it passes two messages between the remote and the main device. After that,
  the two devices communicate directly.

Host Cata if you want to:

- Use a copy that you control, for example a changed copy, or a fixed version.
- Let other people, for example your band, use your copy.

For all other uses, [usecata.app](https://usecata.app) is sufficient. You can use a remote and install
Cata as an app from it.

## Requirements

- **HTTPS and a domain name.** Browsers allow Web MIDI and app installation only on HTTPS sites and on
  `localhost`. A domain name that points to the server lets the proxy get a trusted certificate.
- **Docker, or Node.js 22.**
- **One server process.** The server keeps the pairing messages in memory. Do not run more than one
  process.

> [!NOTE]
> A server that only your local network can reach cannot easily get a certificate that phones trust.
> Use a domain name, or use `pnpm dev` on the computer that is connected to the amp.

## The server

[`web/server/serve.ts`](../web/server/serve.ts) is a small Node.js server with no packages. It serves
the built page (`web/dist/`) and the pairing messages (`/pair`).

| Setting       | Default | Effect                                                                                 |
| ------------- | ------- | -------------------------------------------------------------------------------------- |
| `PORT`        | `8080`  | The port of the server                                                                 |
| `HOST`        | not set | The address that the server listens on. Not set: all addresses                         |
| `TRUST_PROXY` | not set | Set it to `1` behind a proxy. Do not set it without a proxy. Other values do not count |

**Why `TRUST_PROXY`?** The server accepts only ten wrong six-digit codes from one address in ten
minutes. Behind a proxy, all requests come from the address of the proxy. Thus one person who types
wrong codes would stop typed codes for all people. With `TRUST_PROXY=1`, the server reads the address of
the client from the `X-Forwarded-For` header that the proxy adds. Without a proxy, a client could write
a false address in that header, so the setting is off by default.

The server also limits the pairing rooms: 500 in all, 20 from one address, and four requests that wait
in one room. These limits also count the address of the client, so they also need `TRUST_PROXY=1`
behind a proxy.

**Devices nearby** also need the address of the client. The main device lists the devices that come
from the same address, and all private addresses count as one network. Behind a proxy without
`TRUST_PROXY=1`, all clients come from the address of the proxy. Then each main device lists the
devices of all users. They still cannot connect without **Pair** and **Accept**, but they see the
names.

> [!IMPORTANT]
> With `TRUST_PROXY=1`, clients must reach the server only through the proxy. A client that reaches the
> server directly can write any address in `X-Forwarded-For`, and the limits do not stop it.

## Recipe: Docker and Caddy

[Caddy](https://caddyserver.com/) is a web server that gets HTTPS certificates automatically. This
recipe runs Cata and Caddy with Docker Compose.

1. Point your domain name (for example `cata.example.com`) to the server.
2. Open the ports 80 and 443 on the server.
3. Make a folder on the server. Put these two files in it:

   `compose.yaml`:

   ```yaml
   services:
     cata:
       build:
         context: https://github.com/tranhd95/cata.git#main
         args:
           APP_VERSION: ${APP_VERSION:-}
       environment:
         TRUST_PROXY: "1"
       restart: unless-stopped
     caddy:
       image: caddy:2
       ports:
         - "80:80"
         - "443:443"
         - "443:443/udp"
       volumes:
         - ./Caddyfile:/etc/caddy/Caddyfile:ro
         - caddy-data:/data
       restart: unless-stopped
   volumes:
     caddy-data:
   ```

   `Caddyfile` (use your domain name):

   ```caddyfile
   cata.example.com {
   	reverse_proxy cata:8080
   }
   ```

4. In the folder, start the two services:

   ```sh
   docker compose up -d
   ```

5. Open `https://cata.example.com`. Caddy gets the certificate when the first request arrives.

To update Cata to the latest version on `main`:

```sh
docker compose build --pull cata
docker compose up -d
```

To show a version on the page, set `APP_VERSION` when you build, for example
`APP_VERSION=0.2.0 docker compose build --pull cata`. Read [The version of a build](#the-version-of-a-build).

## A different proxy

You can use a different proxy, for example nginx or Traefik. The proxy must:

1. Serve HTTPS.
2. Send all paths to the server, also `/pair`.
3. Wait at least 30 seconds for a response. A pairing request can wait 25 seconds for the other device.
4. Add the address of the client to `X-Forwarded-For`. Most proxies do this. Then set `TRUST_PROXY=1`.

## Without Docker

In the top folder of the repository:

```sh
pnpm install --frozen-lockfile
pnpm build
cd web
HOST=127.0.0.1 TRUST_PROXY=1 PORT=8080 pnpm serve
```

`HOST=127.0.0.1` lets only programs on the same computer, such as the proxy, connect to the server.

In a clone of the repository, `pnpm build` gets the version from git. To give a different version, set
`APP_VERSION`, for example `APP_VERSION=0.2.0 pnpm build`.

Put a proxy with HTTPS in front of it. With Caddy, the `Caddyfile` contains
`reverse_proxy localhost:8080`.

## The version of a build

Each build has a version. The welcome dialog of the page shows it, and the server sends it at
`/version.json`:

```json
{ "version": "0.1.1-3-gf10fb01" }
```

Thus `curl https://cata.example.com/version.json` tells you which build a server has.

The build takes the version from the first of these that is available:

1. The variable `APP_VERSION`, if it is not empty.
2. `git describe --tags --always --dirty`. At the tag `v0.1.1`, the version is `0.1.1`. Three commits
   after the tag, it is `0.1.1-3-gf10fb01`. With changes that are not committed, `-dirty` is at the end.
3. The version in the `package.json` file in the top folder of the repository.

The version has no `v` at the start.

A Docker build cannot ask git, because `.dockerignore` does not send the `.git` folder. Thus give the
version as the build argument `APP_VERSION`:

```sh
docker build --build-arg APP_VERSION="$(git describe --tags --always --dirty)" -t cata .
```

Without the argument, the image has the version in `package.json`. In Compose, give the argument in
`build.args`, as in the [recipe](#recipe-docker-and-caddy).

> [!NOTE]
> Deployment scripts can use the build argument `APP_VERSION` and the file `/version.json`. Their names
> and the shape of the file do not change.

## Static hosting

You can also put `web/dist/` on a static host. Then send the requests to `/pair` to `serve.ts`.
Without `/pair`, all functions of the page operate, but you cannot use a remote.

The page uses no external sites: no CDN, no fonts from other servers and no analytics.

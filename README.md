# Cinemafia — Hexagonal (Ports & Adapters)

A NestJS backend for **Cinemafia**, a movie‑fan‑club cinema network, built with a
**Hexagonal (Ports & Adapters)** architecture: a **framework‑agnostic domain and
application core** surrounded by **adapters**, wired only through **ports**
(interfaces), with every dependency pointing **inward** to the core. The domain and
use‑cases know nothing about NestJS, Prisma or HTTP.

This repository is one implementation in a portfolio series that builds the **same
domain across several server‑side architectures**, so the architectural
differences stand out against an unchanging domain. It is project **#3**, and it
**conforms to the REST contract frozen by the Layered baseline (#1)** — same
endpoints, same DTO shapes. Architecture changes how the code is *organized*, not
the external contract.

> 👉 Compare with the siblings: **[Cinemafia — Layered](https://github.com/vadim-stepanov/cinemafia-layered)** (#1)
> and **[Cinemafia — Modular Monolith](https://github.com/vadim-stepanov/cinemafia-modular)** (#2).

> Runs locally only; it is never deployed. The domain is a vehicle for
> demonstrating backend architecture, not a real business.

---

## The domain

Cinemafia is framed as a **club for film fans**, not a ticket marketplace. Two
ideas drive the whole model:

- **Curated sessions, not single screenings.** A *session* bundles one or more
  movies into a themed event — a genre block, a mixed combo, a marathon, a
  director's cut, a special event with guests, or a premiere.
- **Two independent axes of status.** Paid **membership** is the entry ticket to
  the club (tiers `BASIC` / `PLUS` / `PRO`, with a lifecycle and a guest quota).
  Earned **loyalty degree** is your standing in the inner circle — it accumulates
  from confirmed bookings and unlocks gated sessions and a larger guest quota. You
  *pay* to get in; you *earn* your way up.

The **signature domain logic** is resolving **entitlements** from
`(membership tier, loyalty degree)` — the effective guest quota, the member
discount, and whether a member may access a gated session. In this architecture it
is a **pure domain service in the shared kernel** (`EntitlementsResolver`),
unit‑tested without a framework or a database.

### Booking lifecycle

A booking captures seats (by tier) or a whole group cabin, holds them under a TTL,
and then moves through a small state machine:

```mermaid
stateDiagram-v2
    [*] --> HELD: hold — capture + price-lock + TTL
    HELD --> CONFIRMED: confirm — emulated payment succeeds
    HELD --> EXPIRED: TTL sweep / payment failed
    CONFIRMED --> CANCELLED: cancel — refund policy
```

Seat and cabin **contention** ("two people grab the last seat") is resolved in the
database: partial unique indexes guarantee a resource is held or confirmed by at
most one active booking per session.

---

## What "Hexagonal" means here

The codebase is split into a **core** that holds the business logic and **adapters**
that connect it to the outside world. They meet only at **ports**:

- **The core is framework‑free.** `domain/` (entities/value types as plain TS,
  domain services, domain errors) and `application/` (use‑cases + port interfaces +
  command/result types) contain **no `@nestjs/*` and no `PrismaClient`**. Only
  `infrastructure/` imports the framework and the ORM.
- **Driving (input) ports** are the use‑case interfaces the world calls
  (`HoldBookingUseCase`, `GetMeUseCase`, …). **Driven (output) ports** are what the
  core needs from the world (`BookingRepository`, `PaymentGateway`,
  `DomainEventPublisher`, `Clock`, …).
- **Adapters** implement the ports. Driving adapters are NestJS controllers (and
  the cron scheduler, and the event listeners); driven adapters are the Prisma
  repositories, the emulated payment/notification channels, the system clock and
  the event‑emitter bridge — plus **in‑memory adapters used in tests**.
- **All dependencies point inward.** Controllers depend on input ports; the core
  depends on output ports; adapters depend on the core's ports — never the reverse.

The flow of control is `HTTP adapter → input port (use‑case) → [domain + output
ports] → driven adapters`, while every **dependency arrow** points at the core.

### The payoff (and how it differs from #2)

In the Modular Monolith (#2) the domain was still **anemic and coupled to
Prisma/Nest** — boundaries were between modules, but every service imported the
framework and the ORM. Here the boundary runs **between the core and
infrastructure**, which buys two concrete things:

**1. The core is tested with no Nest and no Postgres.** A use‑case is a plain class
you instantiate with fake adapters:

```ts
// booking/application/booking.service.spec.ts — no database, no DI container
const service = new BookingService(
  new InMemoryBookingRepository(),   // fake driven adapter
  new StubPayment("SUCCEEDED"),
  new StubCatalog(session, [seatA]),
  new StubMember(proMember),
  new FixedClock(),
  capturingPublisher,
  new EntitlementsResolver(),         // the real domain service
  policy,
);
await service.hold({ userId, sessionId, seatIds: ["seatA"] });
```

**2. Adapters are swapped by a single DI rebind, the core unchanged.** When the
booking context did not exist yet, `browse` resolved seat availability through a
placeholder adapter that returned "nothing taken"; once booking landed, the same
`SeatAvailabilityPort` was rebound to a booking‑backed adapter — one line in a
module, zero changes to `browse`'s core. The emulated `PaymentGateway` ↔ a real PSP
is the same move.

---

## Key decisions & trade‑offs (the honest part)

The notable decisions, recorded as they were made during development; the
load‑bearing ones:

- **Framework‑free use‑cases, wired by hand.** NestJS resolves constructor
  dependencies from decorator metadata, which would force `@Injectable` (and thus
  `@nestjs/*`) into the application layer. To keep the core truly framework‑free,
  use‑cases carry **no decorators** and are built with `useFactory` providers in the
  infrastructure module. The cost is a little more wiring; the payoff is the
  plain‑`new` testability above.
- **Honest boilerplate.** Ports, adapters and three mapping hops
  (DTO ↔ command ↔ result ↔ persistence row) are real overhead, heavier than
  Layered/Modular for the CRUD‑ish parts. That is the price of isolation — Hexagonal
  pays off where the core's value and adapter‑swappability outweigh the ceremony.
- **No `UnitOfWork` port.** No transaction spans more than one repository here, so
  atomicity lives inside the booking persistence adapter (its `$transaction`) and
  the core stays ignorant of transactions. An explicit `TransactionRunner` port
  would be introduced only if multi‑aggregate atomicity appeared (expected in #4).
- **Ceremony metered to where it earns its keep.** The transactional core
  (`booking`) inverts its cross‑context dependencies through its own **ACL ports**
  (`SessionCatalogPort`, `MemberPort`) — the showcase of the style. Thin contexts
  (`browse`, `club-notes`, `loyalty`, `support`) call their neighbours' published
  driving ports **directly**, avoiding a near‑duplicate port + adapter per
  neighbour.
- **Still not tactical DDD.** The domain is thin but isolated — no rich aggregates
  enforcing invariants, no domain events as first‑class objects. That depth is the
  Clean + DDD project (#4); brokers/sagas are the distributed projects (#5+).
- **Runtime‑enforced response DTOs, without collapsing the use‑case boundary.**
  Every response DTO carries `@Expose()` + `@ApiProperty()`, with
  `ClassSerializerInterceptor` wired globally — the same defense‑in‑depth as #1/#2.
  Unlike those siblings, use‑cases here keep returning their own framework‑free
  result/view types instead of the DTO class directly: the DTO carries
  `@nestjs/swagger` decorators, an infrastructure concern, so returning it from
  `application/` would invert the dependency the architecture exists to enforce.
  The HTTP adapter's mapper function stays the one place that translation happens.

---

## Project structure

A **hexagon per bounded context** — each context carries its own
`domain / application / infrastructure`, and dependencies only point inward:

```
src/
├── shared/
│   ├── kernel/                  # framework-free: EntitlementsResolver (signature),
│   │                            # domain errors, Clock + DomainEventPublisher ports
│   └── infrastructure/          # config (zod), prisma, auth, exception filter,
│                                # health, system clock + event-emitter adapters
├── catalog/                     # sessions/halls/seats/cabins — headless (no controller)
│   ├── domain/  application/ (ports/in · ports/out)  infrastructure/ (persistence)
├── members/                     # /me + entitlements; MemberDirectory / MemberLoyalty
├── booking/                     # hold → confirm → cancel → expiry (the core)
│   ├── domain/                  # status machine + pure pricing/refund
│   ├── application/             # use-cases + ports (repository, payment, ACLs)
│   └── infrastructure/          # http · persistence (tx) · payment · schedule · ACL adapters
├── browse/                      # public /sessions read — composition over catalog + booking
├── loyalty/                     # reacts to BookingConfirmed — no tables, no controller
├── notifications/               # emulated channel — reacts to events
├── club-notes/                  # members-only notes
└── support/                     # emulated tickets — publishes an event
```

The Prisma models are a **persistence‑adapter concern**: the domain works with its
own types and the adapter maps at the boundary. The schema is split by context
under [`prisma/schema/`](prisma/schema), with cross‑context references by id only.

### Context map

Solid arrows are calls through ports (a controller/use‑case calling an input port,
or a driven adapter bridging to a neighbour); dashed arrows are in‑process domain
events. **Every arrow points one way — the context graph is acyclic.**

```mermaid
flowchart TD
    Client([Client]) -->|HTTP /api/v1| browse
    Client --> members
    Client --> booking
    Client --> cn["club-notes"]
    Client --> support

    browse --> catalog["catalog · headless"]
    browse -->|SeatAvailabilityPort| booking
    booking -->|SessionCatalogPort| catalog
    booking -->|MemberPort| members
    booking --> ent["EntitlementsResolver ⟵ signature (kernel)"]
    members --> ent
    cn --> members
    cn --> catalog
    cn --> booking
    support --> members

    booking -. BookingConfirmed .-> loyalty
    booking -. BookingConfirmed .-> notifications["notifications · emulated"]
    support -. SupportTicketCreated .-> notifications
    loyalty -. MemberLoyalty .-> members
```

---

## Tech stack

TypeScript · NestJS 11 · Prisma 7 + PostgreSQL · Docker Compose · Vitest +
supertest · ESLint (flat) + Prettier. No Redis or message broker — in‑process
events, Postgres‑backed hold TTL and seat contention. (Those belong to the
distributed implementations in the series.)

---

## Getting started

Requires Node 24 (see `.nvmrc`) and Docker.

```bash
cp .env.example .env        # local config (Postgres on host port 5444)
docker compose up -d        # start PostgreSQL
npm install
npm run prisma:generate     # generate the Prisma client
npm run prisma:migrate      # apply migrations
npm run db:seed             # load demo data (optional, recommended)
npm run start:dev           # http://localhost:3000
```

- **Swagger UI:** http://localhost:3000/docs · **OpenAPI spec:** `/docs-json`
- **Health probe:** http://localhost:3000/api/health
- **Tests:** `npm test` (unit) and `npm run test:e2e` (needs Postgres running)

> The Docker Postgres runs on host port **5444** so this repo can run alongside
> its sibling implementations in the series without a port clash.

### Trying it out

All authenticated routes accept an emulated identity via the `X-User-Id` header
(or a `Bearer` token). The seed creates demo members you can act as:

| User          | Membership | Loyalty | Notes                       |
| ------------- | ---------- | ------- | --------------------------- |
| `u-boss`      | PRO        | 8       | full access, biggest quota  |
| `u-capo`      | PLUS       | 4       | mid tier                    |
| `u-associate` | BASIC      | 1       | entry tier                  |
| `u-rookie`    | —          | 0       | no membership               |
| `u-lapsed`    | EXPIRED    | 2       | membership no longer active |

```bash
curl localhost:3000/api/v1/sessions
curl localhost:3000/api/v1/me -H "X-User-Id: u-boss"
```

A ready‑made **Bruno collection** in [`/bruno`](bruno) walks the whole vertical
flow (browse → me → hold → confirm → notes → cancel → support). Open it with the
Bruno app or the VS Code Bruno extension and select the `local` environment.

It represents one booking's lifecycle, so it is **stateful**:

- The easiest way is Bruno's **Run** (collection runner) — it executes the requests
  in order, passes ids between them, and ends with `cancel`, which frees the seat,
  so you can run it again and again.
- Running requests **individually** also works: the read requests and `hold` are
  self‑sufficient (the `local` environment defaults to the seeded `demo-session` /
  `demo-seat`), while `confirm` / `cancel` need the `bookingId` produced by `hold`.
- The seed is a **full reset**: `npm run db:seed` (or `npm run db:reset`) wipes the
  domain tables and re‑inserts the same fixed demo dataset — it never accumulates
  duplicates. Run it whenever you want a clean slate (e.g. if a stale hold makes
  `hold` return `409`).

---

## API contract

This repository **conforms to** the canonical REST contract defined by the Layered
baseline (#1). The machine‑readable artifact is committed at
[`docs/openapi.json`](docs/openapi.json); an e2e test builds the live `/docs-json`
and verifies it matches (same paths, operations and DTO schemas — zero drift).
Conventions: global prefix `/api` with URI versioning (`/api/v1/...`); infra routes
(`/api/health`) are version‑neutral; money is integer cents; timestamps are ISO
8601; a single error shape `{ statusCode, error, message, path, timestamp }`.

| Area     | Endpoints                                                                                    | Context |
| -------- | -------------------------------------------------------------------------------------------- | ------- |
| Catalog  | `GET /sessions`, `GET /sessions/:id`                                                          | browse → catalog + booking |
| Identity | `GET /me`                                                                                     | members |
| Booking  | `POST /bookings/hold` · `/:id/confirm` · `/:id/cancel`, `GET /bookings`, `GET /bookings/:id`  | booking |
| Club     | `GET/POST /sessions/:id/notes`                                                                | club-notes |
| Support  | `POST /support`                                                                              | support |

---

## Emulated boundaries

Peripheral mechanisms that are not the subject of the demo are **working proxies
that emulate behavior**, not dead stubs. In Ports & Adapters they are simply
**adapters behind a port** — swapping the fake for a real implementation is a DI
rebind, and the core never changes:

- **Auth** — issues/decodes a token, or accepts an `X-User-Id` header. No
  passwords, OTP or sessions.
- **Payment** (`PaymentGateway` port) — a charge/refund gateway that simulates
  latency, a configurable failure rate, and idempotency by key.
- **Notifications** (`NotificationChannel` port) — logs the "delivery" instead of
  sending anything.

---

## Testing

- **Unit on the core, with no database** — the Hexagonal superpower. Use‑cases and
  domain services run against **in‑memory driven adapters**: entitlement resolution
  (tier × degree, caps, early‑access window), booking hold/confirm/eligibility/
  payment‑failure, pricing and refund math, and loyalty accrual.
- **End‑to‑end** (supertest, real Prisma + Postgres) on the canonical flow, the
  seat‑contention race (409), hold expiry, the `BookingConfirmed → loyalty`
  reaction through the real in‑process event, the club‑notes gating, and contract
  conformance against the frozen `openapi.json`.

---

## Author

Vadim Stepanov — fullstack engineer.

- GitHub: [@vadim-stepanov](https://github.com/vadim-stepanov)
- LinkedIn: [linkedin.com/in/vadim-stepanov-98936150/](https://www.linkedin.com/in/vadim-stepanov-98936150/)
- Email: vadim.stepanov.mailbox@gmail.com

---

## License

MIT.

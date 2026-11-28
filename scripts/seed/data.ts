// Fixed, fictional seed data. Isolation tests (M3) reference these IDs and emails,
// so changing a value here changes what those tests assert against.

export type SeedUser = { id: string; email: string; displayName: string };

export type SeedStudio = {
  id: string;
  slug: string;
  name: string;
  address: string;
  timezone: string;
  owner: SeedUser;
  trainer: SeedUser;
  services: { id: string; name: string; durationMinutes: number }[];
  clients: { id: string; name: string; email: string; phone: string }[];
  appointments: {
    id: string;
    clientId: string;
    serviceId: string;
    trainer: "owner" | "trainer";
    startsAt: string;
    status: "booked" | "completed" | "cancelled";
  }[];
};

export const studioA: SeedStudio = {
  id: "a0000000-0000-4000-8000-000000000001",
  slug: "studio-a",
  name: "Alder Street Studio",
  address: "12 Alder Street",
  timezone: "UTC",
  owner: {
    id: "a0000000-0000-4000-8000-0000000000a1",
    email: "owner.a@example.com",
    displayName: "Avery Owner",
  },
  trainer: {
    id: "a0000000-0000-4000-8000-0000000000a2",
    email: "trainer.a@example.com",
    displayName: "Alex Trainer",
  },
  services: [
    { id: "a0000000-0000-4000-8000-0000000005a1", name: "Private session", durationMinutes: 60 },
    { id: "a0000000-0000-4000-8000-0000000005a2", name: "Intro session", durationMinutes: 30 },
  ],
  clients: [
    {
      id: "a0000000-0000-4000-8000-000000000ca1",
      name: "Casey Client",
      email: "casey.a@example.com",
      phone: "555-0101",
    },
    {
      id: "a0000000-0000-4000-8000-000000000ca2",
      name: "Jordan Client",
      email: "jordan.a@example.com",
      phone: "555-0102",
    },
  ],
  appointments: [
    {
      id: "a0000000-0000-4000-8000-0000000a0a01",
      clientId: "a0000000-0000-4000-8000-000000000ca1",
      serviceId: "a0000000-0000-4000-8000-0000000005a1",
      trainer: "trainer",
      startsAt: "2026-12-07T09:00:00Z",
      status: "booked",
    },
    {
      id: "a0000000-0000-4000-8000-0000000a0a02",
      clientId: "a0000000-0000-4000-8000-000000000ca2",
      serviceId: "a0000000-0000-4000-8000-0000000005a2",
      trainer: "owner",
      startsAt: "2026-12-08T10:00:00Z",
      status: "booked",
    },
    {
      id: "a0000000-0000-4000-8000-0000000a0a03",
      clientId: "a0000000-0000-4000-8000-000000000ca1",
      serviceId: "a0000000-0000-4000-8000-0000000005a1",
      trainer: "trainer",
      startsAt: "2026-11-30T09:00:00Z",
      status: "completed",
    },
  ],
};

export const studioB: SeedStudio = {
  id: "b0000000-0000-4000-8000-000000000001",
  slug: "studio-b",
  name: "Birch Lane Studio",
  address: "34 Birch Lane",
  timezone: "UTC",
  owner: {
    id: "b0000000-0000-4000-8000-0000000000b1",
    email: "owner.b@example.com",
    displayName: "Blake Owner",
  },
  trainer: {
    id: "b0000000-0000-4000-8000-0000000000b2",
    email: "trainer.b@example.com",
    displayName: "Bailey Trainer",
  },
  services: [
    { id: "b0000000-0000-4000-8000-0000000005b1", name: "Group class", durationMinutes: 45 },
  ],
  clients: [
    {
      id: "b0000000-0000-4000-8000-000000000cb1",
      name: "Riley Client",
      email: "riley.b@example.com",
      phone: "555-0201",
    },
    {
      id: "b0000000-0000-4000-8000-000000000cb2",
      name: "Morgan Client",
      email: "morgan.b@example.com",
      phone: "555-0202",
    },
  ],
  appointments: [
    {
      id: "b0000000-0000-4000-8000-0000000b0b01",
      clientId: "b0000000-0000-4000-8000-000000000cb1",
      serviceId: "b0000000-0000-4000-8000-0000000005b1",
      trainer: "trainer",
      startsAt: "2026-12-07T11:00:00Z",
      status: "booked",
    },
    {
      id: "b0000000-0000-4000-8000-0000000b0b02",
      clientId: "b0000000-0000-4000-8000-000000000cb2",
      serviceId: "b0000000-0000-4000-8000-0000000005b1",
      trainer: "owner",
      startsAt: "2026-12-09T17:00:00Z",
      status: "cancelled",
    },
  ],
};

export const studios = [studioA, studioB];

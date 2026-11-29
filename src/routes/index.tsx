import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Studio Session Manager — studio bookings" },
      {
        name: "description",
        content: "Manage your personal training studio's bookings, clients and services.",
      },
      { property: "og:title", content: "Studio Session Manager — studio bookings" },
      {
        property: "og:description",
        content: "Manage your personal training studio's bookings, clients and services.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/calendar" });
  },
});

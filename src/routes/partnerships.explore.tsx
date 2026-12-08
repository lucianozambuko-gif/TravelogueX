import { createFileRoute } from "@tanstack/react-router";
import { DirectoryBrowser, directoryOptions } from "@/components/partnerships/directory-browser";
import { pageHead } from "@/lib/partnerships/platform";

export const Route = createFileRoute("/partnerships/explore")({
  head: () =>
    pageHead(
      "CBT enterprise directory",
      "Search community-based tourism enterprises by country, city or town, category, ownership and services, and discover fair partnership opportunities.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryOptions),
  component: Explore,
});

function Explore() {
  return <DirectoryBrowser kind="cbt" />;
}

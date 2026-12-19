import { createFileRoute } from "@/companion/router";
import { DirectoryBrowser, directoryOptions } from "@/companion/components/partnerships/directory-browser";
import { pageHead } from "@/companion/lib/partnerships/platform";

export const Route = createFileRoute("/partnerships/companies")({
  head: () =>
    pageHead(
      "Tourism company directory",
      "Search tourism companies by country, city or town, category, services and markets to build equitable partnerships with community-based tourism enterprises.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryOptions),
  component: Companies,
});

function Companies() {
  return <DirectoryBrowser kind="company" />;
}

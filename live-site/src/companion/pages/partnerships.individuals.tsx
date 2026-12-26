import { createFileRoute } from "@/companion/router";
import { DirectoryBrowser, directoryOptions } from "@/companion/components/partnerships/directory-browser";
import { pageHead } from "@/companion/lib/partnerships/platform";

export const Route = createFileRoute("/partnerships/individuals")({
  head: () =>
    pageHead(
      "Individual member directory",
      "Search opted-in individual TravelogueX Partnerships members by country, city or town, interests, languages and travel or participation style.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(directoryOptions),
  component: Individuals,
});

function Individuals() {
  return <DirectoryBrowser kind="individual" />;
}

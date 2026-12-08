import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FeatureTag } from "@/components/groups/CommunityGroups";

type Step = { title: string; body: string; tag?: "free" | "premium" };

const CONNECTIONS: Step[] = [
  { title: "Find people", body: "Open Members and search by name, the countries people have visited, or where they live now.", tag: "free" },
  { title: "Send a connection request", body: "On a member's profile, press Connect. They see your request on their Messages page.", tag: "free" },
  { title: "Accept or decline", body: "Requests sent to you appear at the top of this page. Accept the people you want to talk to.", tag: "free" },
];

const MESSAGES: Step[] = [
  { title: "Who you can message", body: "Private messages work between accepted connections only, so nobody can write to you out of the blue." },
  { title: "Start a conversation", body: "Pick a connection on the left, type in the box at the bottom and press send.", tag: "premium" },
  { title: "Notifications", body: "New messages show a number badge next to Messages & Groups in the menu." },
];

const GROUPS: Step[] = [
  { title: "1. Create a group", body: "Press Create a group in the Community Group Chats section. You become its admin.", tag: "premium" },
  { title: "2. Name and describe it", body: "Give the group a clear name (e.g. \"Solo travellers in Italy\"), a short description and a few keywords such as italy, food tourism or budget travel. Keywords help people find it." },
  { title: "3. Public or private", body: "Public groups can be joined straight away. Private groups receive join requests that the admin approves or declines." },
  { title: "4. Search and discover groups", body: "Type a keyword in the group search, or tap a suggestion like Backpacking, Italy or Food tourism. Cards show the member count and whether a group is public or private.", tag: "free" },
  { title: "5. Ask to join", body: "Press Join group (public) or Request to join (private). You can withdraw a request while it is waiting.", tag: "free" },
  { title: "6. Approving requests", body: "Admins see Join requests next to the group chat. Tick to approve, cross to decline. The member sees the result on the group card." },
  { title: "7. Invite your connections", body: "Admins can invite any accepted connection from the Invite a connection list. The invitation appears at the top of the person's groups section." },
  { title: "8. Talk to the group", body: "Open a group you belong to and use the chat. Everyone in the group can read it; Premium members can write.", tag: "premium" },
  { title: "9. Manage members", body: "Admins can edit the group, make another member admin, or remove a member. Anyone can leave a group at any time. Before the last admin leaves, they must make someone else admin." },
  { title: "10. Connecting groups", body: "Linking groups to each other is not available yet. For now, share a group's name so people can search for it." },
];

const Steps = ({ steps }: { steps: Step[] }) => (
  <ol className="space-y-3">
    {steps.map((s) => (
      <li key={s.title} className="rounded-md border border-border bg-background/40 p-3">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
          {s.title} {s.tag && <FeatureTag kind={s.tag} />}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
      </li>
    ))}
  </ol>
);

/** "How Connections, Messages and Groups Work": one expandable guide with a panel per feature. */
const HowItWorksGuide = () => (
  <section aria-labelledby="how-it-works" className="rounded-lg border border-border bg-card px-4">
    <h2 id="how-it-works" className="pt-4 font-display text-lg font-semibold">
      How Connections, Messages and Groups Work
    </h2>
    <Accordion type="multiple" className="w-full">
      <AccordionItem value="connections">
        <AccordionTrigger className="text-sm">How connections work</AccordionTrigger>
        <AccordionContent>
          <Steps steps={CONNECTIONS} />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="messages">
        <AccordionTrigger className="text-sm">How private messages work</AccordionTrigger>
        <AccordionContent>
          <Steps steps={MESSAGES} />
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="groups" className="border-b-0">
        <AccordionTrigger className="text-sm">How groups work</AccordionTrigger>
        <AccordionContent>
          <Steps steps={GROUPS} />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  </section>
);

export default HowItWorksGuide;

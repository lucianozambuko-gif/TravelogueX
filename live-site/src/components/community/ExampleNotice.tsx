import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Info } from "lucide-react";

/** Banner on the page of an invented listing or host. Also asks search engines not to list the page. */
const ExampleNotice = ({ what }: { what: "listing" | "host" }) => {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  return (
    <div role="note" className="flex items-start gap-3 rounded-xl border-2 border-dashed border-primary/50 bg-primary/10 p-4 text-sm font-body">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <p className="text-foreground">
        <span className="font-semibold">
          {what === "host" ? "Example profile. This host isn't real." : "Example listing. It isn't real and can't be booked."}
        </span>{" "}
        We made it up to show what {what === "host" ? "a host's page" : "a listing"} looks like on TravelogueX.{" "}
        <Link to="/dashboard?section=listings" className="font-semibold text-accent hover:underline">
          List your own project
        </Link>
      </p>
    </div>
  );
};

export default ExampleNotice;

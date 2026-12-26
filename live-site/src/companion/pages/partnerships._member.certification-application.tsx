import { createFileRoute, Link } from "@/companion/router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Award, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { getMyCertificationWorkspace } from "@/companion/lib/partnerships/assessment.functions";
import { CertificationApplicationForm } from "@/companion/components/partnerships/certification-application-form";

const options = queryOptions({
  queryKey: ["my-certification"],
  queryFn: () => getMyCertificationWorkspace(),
});
export const Route = createFileRoute("/partnerships/_member/certification-application")({
  head: () =>
    pageHead(
      "My certification assessments",
      "Complete a GCBTAS CBT self-assessment or private-company CBT Partner assessment and track independent review.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: CertificationApplication,
});

function CertificationApplication() {
  const { data } = useSuspenseQuery(options);
  const queryClient = useQueryClient();
  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ["my-certification"] });
    await queryClient.invalidateQueries({ queryKey: ["public-directory"] });
  }
  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">SELF-ASSESSMENT. INDEPENDENT DECISION.</div>
        <h1 className="page-title">Certification applications</h1>
        <p>
          Use your registered organisation to submit current scores and evidence. Public recognition
          appears only after approval and remains linked to its validity period.
        </p>
      </div>
      <div className="notice-panel">
        <Award />
        <p>
          CBT enterprises are certified directly with GCBTAS. Private companies use certification
          for private tourism companies (adjusted GCBTAS), through the partnership mechanisms they
          use; this never certifies them as community-owned CBT.
        </p>
      </div>
      {data.organisations.length ? (
        <div className="content-list">
          {data.organisations.map((organisation) => (
            <CertificationApplicationForm
              key={organisation.id}
              organisation={organisation}
              applications={data.applications}
              onChanged={refresh}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Building2 />
          <h3>Register an organisation first</h3>
          <p>
            Complete the CBT enterprise or tourism company registration, including GCBTAS alignment
            details, before applying.
          </p>
          <Button asChild>
            <Link to="/partnerships/dashboard">Complete registration</Link>
          </Button>
        </div>
      )}
    </main>
  );
}

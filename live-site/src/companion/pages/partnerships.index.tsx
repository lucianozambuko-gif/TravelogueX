import { createFileRoute, Link } from "@/companion/router";
import {
  ArrowRight,
  ArrowUpRight,
  Globe2,
  Sprout,
  Building2,
  Compass,
  Check,
  ShieldCheck,
  MapPin,
  Handshake,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { DestinationCards } from "@/companion/components/partnerships/destination-cards";
import landscapeAsset from "@/companion/assets/partnerships/community-landscape.jpg.asset.json";
const landscape = landscapeAsset.url;
export const Route = createFileRoute("/partnerships/")({
  head: () =>
    pageHead(
      "Community tourism. Connected.",
      "Facilitating CBT development, a stronger tourism sector and equitable partnerships between community enterprises, private tourism companies and individuals.",
    ),
  component: Index,
});
const groups = [
  {
    type: "cbt",
    directory: "/partnerships/explore",
    icon: Sprout,
    title: "CBT businesses & projects",
    description: "Your community. Your enterprise. New opportunities to grow on your own terms.",
    benefits: [
      "Connect with commercial partners",
      "Reach new markets & audiences",
      "Share your community’s story",
    ],
    cta: "Join as a CBT business",
  },
  {
    type: "company",
    directory: "/partnerships/companies",
    icon: Building2,
    title: "Tourism companies",
    description:
      "Build meaningful partnerships that open new markets and create shared commercial value.",
    benefits: [
      "Discover community-led suppliers",
      "Develop new products together",
      "Build your partnership portfolio",
    ],
    cta: "Join as a tourism company",
  },
  {
    type: "individual",
    directory: "/partnerships/individuals",
    icon: Compass,
    title: "Curious individuals",
    description:
      "Go beyond the familiar. Discover community tourism and connect with the places that inspire you.",
    benefits: [
      "Discover destinations & local culture",
      "Save your favourite initiatives",
      "Learn, follow & get involved",
    ],
    cta: "Join as an individual",
  },
] as const;
function Index() {
  return (
    <main>
      <section className="hero">
        <img
          className="hero-image"
          src={landscape}
          alt="Terraced fields and village homes in a lush Vietnamese mountain valley"
          width={1920}
          height={1024}
          fetchPriority="high"
        />
        <div className="container hero-content">
          <div className="eyebrow">
            <Globe2 size={13} />
            DEVELOPING CBT. STRENGTHENING TOURISM. FAIR PARTNERSHIPS.
          </div>
          <h1>
            TravelogueX Partnerships.
            <br />
            Community tourism, <em>growing together.</em>
          </h1>
          <p className="hero-description">
            We contribute to community-based tourism development, help improve the tourism sector,
            and foster equitable, just partnerships between CBT enterprises and private tourism
            companies.
          </p>
          <div className="hero-actions">
            <Button asChild size="lg">
              <Link to="/partnerships/explore">
                Explore community tourism <ArrowRight />
              </Link>
            </Button>
            <Button variant="secondary" asChild size="lg">
              <Link to="/partnerships/opportunities">
                Find a partnership <ArrowUpRight />
              </Link>
            </Button>
          </div>
          <div className="hero-detail">
            <ShieldCheck size={14} />
            Community-led. Commercially connected. Open to everyone.
          </div>
        </div>
        <div className="hero-location">
          <MapPin size={12} />
          Inspired by the landscapes of Vietnam
        </div>
      </section>
      <div className="network-band">
        <div className="container">
          <span>Three communities. One shared future.</span>
          <span>
            <Sprout />
            Community tourism enterprises
          </span>
          <span>
            <Building2 />
            Tourism companies
          </span>
          <span>
            <Compass />
            Individual explorers
          </span>
        </div>
      </div>
      <section className="container section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">FIND YOUR PLACE IN THE NETWORK</div>
            <h2>Different journeys. Common ground.</h2>
            <p className="section-subtitle">
              A place for the people who make tourism possible — and those who want to discover it.
            </p>
          </div>
        </div>
        <div className="member-grid swipe-row">
          {groups.map((group) => (
            <article className="member-card" key={group.type}>
              <group.icon className="member-icon" size={28} />
              <h3>{group.title}</h3>
              <p>{group.description}</p>
              <details className="mechanism-fold">
                <summary>What's included</summary>
                <ul>
                  {group.benefits.map((benefit) => (
                    <li key={benefit}>
                      <Check />
                      {benefit}
                    </li>
                  ))}
                </ul>
              </details>
              <div className="card-actions">
                <Button asChild variant={group.type === "individual" ? "default" : "outline"}>
                  <Link to="/partnerships/auth" search={{ mode: "register", type: group.type }}>
                    {group.cta}
                    <ArrowUpRight />
                  </Link>
                </Button>
                <Button asChild variant="link">
                  <Link to={group.directory}>
                    Search directory <ArrowRight />
                  </Link>
                </Button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="section section-alt">
        <div className="container">
          <div className="section-heading">
            <div>
              <div className="eyebrow">A WORLD WORTH CONNECTING WITH</div>
              <h2>Closer to places. Closer to communities.</h2>
              <p className="section-subtitle">
                Destination inspiration · Illustrative imagery, not registered businesses.
              </p>
            </div>
            <Button asChild variant="link">
              <Link to="/partnerships/explore">
                Explore CBT <ArrowRight />
              </Link>
            </Button>
          </div>
          <DestinationCards />
        </div>
      </section>
      <section className="container section">
        <Tabs defaultValue="purpose" className="home-tabs">
          <div className="section-heading">
            <div>
              <div className="eyebrow">WHY COMMONGROUND EXISTS · GCBTAS-ALIGNED</div>
              <h2>Developing CBT. Sharing value fairly.</h2>
              <p className="section-subtitle">
                Facilitating community-based tourism development, a more equitable tourism sector
                and certification you can trace.
              </p>
            </div>
            <TabsList>
              <TabsTrigger value="purpose">
                <Handshake />
                Our purpose
              </TabsTrigger>
              <TabsTrigger value="fairness">
                <ShieldCheck />
                Fairness & certification
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="purpose">
            <div className="steps swipe-row">
              {[
                {
                  title: "Contribute to CBT development",
                  text: "Help community enterprises access markets, knowledge, commercial partners and opportunities while retaining ownership and autonomy.",
                },
                {
                  title: "Help improve the tourism sector",
                  text: "Connect community-led and private-sector expertise to develop stronger products, responsible practices and more resilient tourism businesses.",
                },
                {
                  title: "Favour equitable, just partnerships",
                  text: "Encourage voluntary, transparent and nonexclusive relationships between CBT enterprises and tourism companies, with clear responsibilities and shared value.",
                },
              ].map((step, i) => (
                <div key={step.title}>
                  <div className="step-num">0{i + 1}</div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              ))}
            </div>
          </TabsContent>
          <TabsContent value="fairness">
            <p className="section-subtitle">
              Active partnerships receive a fairness and CBT-goal fit score with a short reason. CBT
              enterprises are certified directly with GCBTAS; private tourism companies use
              Certification for private tourism companies (adjusted GCBTAS), through their
              partnership mechanisms.
            </p>
            <div className="steps swipe-row">
              <div>
                <div className="step-num">01</div>
                <h3>Register with context</h3>
                <p>
                  Record ownership, decision authority, consent, benefit sharing, cultural
                  safeguards and environmental practices.
                </p>
              </div>
              <div>
                <div className="step-num">02</div>
                <h3>Assess real partnerships</h3>
                <p>
                  Both parties score six dimensions. One-sided assessments are labelled, and
                  critical community-authority concerns remain visible.
                </p>
              </div>
              <div>
                <div className="step-num">03</div>
                <h3>Review before certification</h3>
                <p>
                  Self-assessment is never certification. Independent evidence review controls every
                  public certification label and validity date.
                </p>
              </div>
            </div>
            <div className="card-actions mt-6">
              <Button asChild>
                <Link to="/partnerships/certification">
                  Explore GCBTAS & certification <ArrowRight />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/partnerships/certification-application">Start an assessment</Link>
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </section>
      <section className="join-band">
        <div className="container">
          <div>
            <div className="eyebrow">YOUR NEXT CONNECTION STARTS HERE</div>
            <h2>Be part of tourism’s shared future.</h2>
            <p>Join a global network built around communities and possibilities.</p>
          </div>
          <Button asChild size="lg">
            <Link to="/partnerships/auth" search={{ mode: "register" }}>
              Join TravelogueX Partnerships <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}

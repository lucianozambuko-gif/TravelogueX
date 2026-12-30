import { NavLink } from "react-router-dom";

const LINKS = [
  { to: "/food-tourism", label: "Overview" },
  { to: "/restaurants", label: "Restaurants and places to eat" },
  { to: "/food-experiences", label: "Food experiences" },
  { to: "/food-partners", label: "For food businesses" },
];

/** The links between the food tourism pages, under the banner. */
const FoodNav = () => (
  <nav aria-label="Food tourism" className="border-b border-border bg-card">
    <div className="container flex gap-1 overflow-x-auto py-2">
      {LINKS.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          className={({ isActive }) =>
            `whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              isActive ? "bg-secondary text-foreground" : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
            }`
          }
        >
          {l.label}
        </NavLink>
      ))}
    </div>
  </nav>
);

export default FoodNav;

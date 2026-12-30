import FoodDirectory from "@/components/food/FoodDirectory";

/** /restaurants: places to eat and drink. */
const RestaurantsPage = () => (
  <FoodDirectory
    group="eat"
    pageTitle="Restaurants and places to eat"
    image="/images/streetfood.jpg"
    title="Eat where the locals eat"
    subtitle="Restaurants, cafes, bakeries, markets and wineries listed by the people who run them."
    emptyTitle="No places to eat are listed yet"
  />
);

export default RestaurantsPage;

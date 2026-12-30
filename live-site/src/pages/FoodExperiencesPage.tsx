import FoodDirectory from "@/components/food/FoodDirectory";

/** /food-experiences: things to do around food. */
const FoodExperiencesPage = () => (
  <FoodDirectory
    group="do"
    pageTitle="Food experiences"
    image="/images/hd/streetfood-tile.webp"
    title="Cook it, pick it, taste it"
    subtitle="Cooking classes, food tours, farm visits, festivals and community kitchens."
    emptyTitle="No food experiences are listed yet"
  />
);

export default FoodExperiencesPage;

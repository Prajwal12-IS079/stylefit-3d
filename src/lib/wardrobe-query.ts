import { queryOptions } from "@tanstack/react-query";
import { listWardrobe } from "./wardrobe.functions";

export const wardrobeQuery = queryOptions({
  queryKey: ["wardrobe"],
  queryFn: () => listWardrobe(),
});

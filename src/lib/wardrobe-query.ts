import { queryOptions } from "@tanstack/react-query";
import { listWardrobe } from "./wardrobe.functions";
import { getDeviceKey } from "./device-key";

export const wardrobeQuery = queryOptions({
  queryKey: ["wardrobe", "account"],
  queryFn: () => listWardrobe({ data: { key: getDeviceKey() } }),
});

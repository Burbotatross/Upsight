const names = [
  "Juniper Row", "Marlow Finds", "Cedar & Thread", "North Loop Closet",
  "Sunday Archive", "Fern Market", "Blue Lantern", "Soft Corner",
  "Maple Street Finds", "Olive Fold", "Common Ground Goods", "Tide & Timber",
  "Golden Hour Closet", "Quiet Studio", "Pine & Parcel", "Westward Wear",
  "Wildflower Edit", "Kindred Closet", "Field Notes Finds", "Little Harbour",
  "Second Story", "Daybreak Goods", "The Worn Label", "Moss & Main",
];

export const sellers = names.map((name, index) => ({
  id: `seller-${String(index + 1).padStart(2, "0")}`,
  name,
  isDemo: true,
}));

const sellersById = new Map(sellers.map(seller => [seller.id, seller]));

export function sellerForIndex(index) {
  // Multiplication by 7 distributes the 180 fixtures evenly across 24 sellers.
  return sellers[(index * 7) % sellers.length];
}

export function findSeller(sellerId) {
  return sellersById.get(sellerId) || null;
}

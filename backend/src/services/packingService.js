function addItems(bucket, category, names) {
  names.forEach((name) => bucket.push({ category, name, packed: false }));
}

const templates = {
  city: {
    clothes: ["comfortable walking shoes", "light sweater", "city day outfit"],
    gear: ["day bag", "portable charger", "transit card holder"]
  },
  beach: {
    clothes: ["swimsuit", "cover-up", "sandals"],
    gear: ["beach towel", "waterproof pouch", "sun hat"]
  },
  hiking: {
    clothes: ["hiking boots", "quick-dry shirt", "trail pants"],
    gear: ["daypack", "headlamp", "small first-aid kit"]
  },
  cruise: {
    clothes: ["formal dinner outfit", "pool outfit", "comfortable deck shoes"],
    gear: ["boarding documents", "lanyard/card holder", "motion sickness meds"]
  },
  business: {
    clothes: ["formal outfit", "backup shirt/blouse", "comfortable shoes"],
    gear: ["laptop", "presentation adapter", "notebook"]
  }
};

export function generatePackingList({
  tripType = "city",
  days = 3,
  rainChance = 0,
  travelerCount = 1,
  kidsCount = 0,
  travelerProfile = "single"
}) {
  const list = [];
  const t = templates[tripType] || templates.city;

  addItems(list, "Documents", ["ID/passport", "wallet/cards/cash", "tickets/reservations"]);
  addItems(list, "Toiletries", ["toothbrush + toothpaste", "deodorant", "medications", "sunscreen"]);
  addItems(list, "Electronics", ["phone charger", "power bank", "headphones"]);
  addItems(list, "Clothing", [
    ...t.clothes,
    `${Math.max(2, days)} tops`,
    `${Math.max(2, days)} underwear`,
    `${Math.max(2, days)} socks`,
    `${Math.max(1, Math.ceil(days / 2))} bottoms`,
    `${Math.max(1, Math.ceil(days / 3))} sleepwear`
  ]);
  addItems(list, "Trip Gear", t.gear);

  if (rainChance > 0.6) addItems(list, "Weather", ["umbrella", "rain jacket"]);
  if (days >= 5) addItems(list, "Trip Gear", ["laundry bag", "extra charger cable"]);
  if (days >= 8) addItems(list, "Trip Gear", ["backup shoes", "travel-size detergent"]);

  if (travelerCount > 1 && travelerProfile === "couple") {
    addItems(list, "Shared Items", ["shared toiletry pouch", "portable speaker", "backup card/cash"]);
  }

  if (kidsCount > 0 || travelerProfile === "family") {
    addItems(list, "Kids", [
      "kids outfits",
      "favorite snack",
      "small toy/book",
      "wipes",
      "kids medicine kit"
    ]);
  }

  const unique = new Map();
  list.forEach((item) => {
    const key = `${item.category}::${item.name}`.toLowerCase();
    if (!unique.has(key)) unique.set(key, item);
  });

  return Array.from(unique.values());
}

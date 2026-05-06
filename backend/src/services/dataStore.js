export const db = {
  trips: [],
  packingLists: {},
  weather: {}
};

let idCounter = 1;
export function nextId(prefix) {
  idCounter += 1;
  return `${prefix}_${idCounter}`;
}

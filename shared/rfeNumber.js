export function productRequestNumber(groupNumber, index) {
  return `${groupNumber}-${String(index + 1).padStart(2, "0")}`;
}

export function formatNominal(value: string) {
  const negative = value.trimStart().startsWith("-");
  const cleaned = value.replace(/[^\d,]/g, "");
  const commaIndex = cleaned.indexOf(",");
  const integer = commaIndex === -1 ? cleaned : cleaned.slice(0, commaIndex);
  const decimal = commaIndex === -1 ? "" : `,${cleaned.slice(commaIndex + 1).replace(/,/g, "")}`;
  const formattedInteger = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${formattedInteger}${decimal}`;
}

export function parseNominal(value: string) {
  return Number(value.replace(/\./g, "").replace(",", "."));
}

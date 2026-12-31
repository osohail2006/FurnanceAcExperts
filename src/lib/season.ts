/** Northern hemisphere: furnaces run from October to April, air conditioning from May to September. */
export function season(date: string): "heating" | "cooling" {
  const month = +date.slice(5, 7);
  return month >= 5 && month <= 9 ? "cooling" : "heating";
}

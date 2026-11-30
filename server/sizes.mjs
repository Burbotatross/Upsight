export const clothingSizes=['XS','S','M','L','XL'];
export const shoeSizes=['6','7','8','9','10','11','12'];

// Old profiles contain one string. Normalize them without a database rewrite.
export function normalizeSizes(value,allowed) {
  const selected=Array.isArray(value)?value:typeof value==='string'&&value?[value]:[];
  return allowed.filter(size=>selected.includes(size));
}

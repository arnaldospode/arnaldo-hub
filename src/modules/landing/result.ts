export function coverageResult({ photos, price, rate, costs }: { photos: number; price: number; rate: number; costs: number }) {
  const gross = photos * price;
  const commission = Math.round(gross * rate) / 100;
  return { gross, commission, profit: Math.round((gross - commission - costs) * 100) / 100 };
}

import { z } from "zod";
import { parseDate } from "@/modules/calendar/dates";

export const moneyFields = {
  tolls: "Pedágios", parking: "Estacionamento", food: "Alimentação", lodging: "Hospedagem",
  credential: "Credenciamento", photographers: "Outros fotógrafos",
  photoPrice: "Valor médio por foto", contract: "Valor fixo contratado", extraIncome: "Outras receitas",
} as const;
export const hourFields = {
  travel: "Deslocamento", coverage: "Cobertura", editing: "Seleção e edição", publishing: "Publicação",
} as const;
export const scenarioFields = { pessimistic: "Pessimista", realistic: "Realista", optimistic: "Otimista" } as const;

const cents = z.number().int().min(0).max(100_000_000);
const decimal = (max: number, precision = 100) => z.number().min(0).max(max)
  .refine(value => Math.abs(value * precision - Math.round(value * precision)) < 0.000001);
const centScale = BigInt(10000);
const halfCent = BigInt(5000);
export const preferencesSchema = z.object({ consumption: decimal(200), photoPrice: cents, commission: decimal(100) });
const coverageSchema = preferencesSchema.extend({
  title: z.string().trim().max(160),
  sport: z.string().trim().max(120),
  city: z.string().trim().max(120),
  date: z.string(),
  distance: decimal(100_000),
  fuelPrice: decimal(100, 1000),
  photos: z.number().int().min(0).max(1_000_000),
  expenses: z.array(z.object({ name: z.string().trim().max(120), amount: cents })).max(30),
  goal: cents.nullable(),
  tolls: cents, parking: cents, food: cents, lodging: cents, credential: cents, photographers: cents,
  contract: cents, extraIncome: cents,
  travel: decimal(10_000), coverage: decimal(10_000), editing: decimal(10_000), publishing: decimal(10_000),
  pessimistic: decimal(1_000), realistic: decimal(1_000), optimistic: decimal(1_000),
});
export const simulationSchema = coverageSchema.refine(input => !!input.sport && !!input.city && !!parseDate(input.date));
export type Simulation = z.infer<typeof coverageSchema>;
export type Preferences = z.infer<typeof preferencesSchema>;
export type SavedSimulation = { id: string; data: Simulation; updated_at: string; event_id: string | null };
export type CalendarOption = { id: string; title: string; event_date: string };

export function newSimulation(preferences?: Preferences): Simulation {
  return {
    title: "", sport: "", city: "", date: "", distance: 0, consumption: 0, fuelPrice: 0, tolls: 0,
    parking: 0, food: 0, lodging: 0, credential: 0, photographers: 0, expenses: [],
    photos: 0, photoPrice: 0, commission: 0, contract: 0, extraIncome: 0,
    travel: 0, coverage: 0, editing: 0, publishing: 0, goal: null, pessimistic: 50, realistic: 100, optimistic: 150,
    ...preferences,
  };
}

export function calculateCoverage(input: Simulation) {
  const missingConsumption = input.distance > 0 && input.consumption <= 0;
  const fuel = input.consumption > 0 ? Math.round(Math.round(input.distance * 100) * Math.round(input.fuelPrice * 1000) / (Math.round(input.consumption * 100) * 10)) : 0;
  const expenses = fuel + input.tolls + input.parking + input.food + input.lodging + input.credential
    + input.photographers + input.expenses.reduce((total, expense) => total + expense.amount, 0);
  const hours = Math.round((input.travel + input.coverage + input.editing + input.publishing) * 100) / 100;
  const baseIncome = input.contract + input.extraIncome;
  const commissionRate = BigInt(Math.round(input.commission * 100));
  const commissionOn = (sales: number) => Number((BigInt(sales) * commissionRate + halfCent) / centScale);

  function outcome(photos: number) {
    const sales = photos * input.photoPrice;
    const gross = sales + baseIncome;
    const commission = commissionOn(sales);
    const received = gross - commission;
    const profit = received - expenses;
    return { photos, gross, commission, received, profit, perHour: hours ? Math.round(profit / hours) : null };
  }

  function salesNeeded(target: number) {
    const remaining = target + expenses - baseIncome;
    if (missingConsumption) return null;
    if (remaining <= 0) return 0;
    if (input.photoPrice === 0 || commissionRate === centScale) return null;

    // Round commission on the full sale total, just as in the projection.
    const unitNet = input.photoPrice * Number(centScale - commissionRate);
    let high = Math.floor(remaining * 10_000 / unitNet) + 1;
    const fits = (photos: number) => {
      const sales = BigInt(photos) * BigInt(input.photoPrice);
      return sales - (sales * commissionRate + halfCent) / centScale >= BigInt(remaining);
    };
    let low = 0;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (fits(middle)) high = middle;
      else low = middle + 1;
    }
    return low;
  }

  const base = outcome(input.photos);
  return {
    ...base, fuel, expenses, hours, missingConsumption,
    margin: base.gross > 0 ? base.profit / base.gross * 100 : null,
    breakEven: salesNeeded(0),
    goalPhotos: input.goal === null ? null : salesNeeded(input.goal),
    scenarios: Object.keys(scenarioFields).map(key => {
      const scenario = key as keyof typeof scenarioFields;
      return { key: scenario, ...outcome(Math.round(input.photos * input[scenario] / 100)) };
    }),
  };
}

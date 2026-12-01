// Value model fitted on the 128 live-token protocols with mcap > 0 and TVL > 0.

export interface TrainRow {
  slug: string;
  tvl: number;
  mcap: number | null;
  category: string | null;
  ageDays: number | null;
  growthPct: number | null;
  listedAt: string | null;
}

export interface FittedModel {
  intercept: number;
  tvlCoef: number;
  growthCoef: number;
  ridgeLambda: { tvl: number; growth: number };
  n: number;
  formula: string;
}

export interface Validation {
  wf50: number;
  wf50Flat: number;
  wf75: number;
  wf75Flat: number;
  wf5Median: number;
  wf5MedianFlat: number;
  loo: number;
  looFlat: number;
}

export const FITTED: FittedModel = {
  intercept: 7.008880,
  tvlCoef: 0.519252,
  growthCoef: -0.098546,
  ridgeLambda: { tvl: 3, growth: 30 },
  n: 128,
  formula: "log(mcap) = 7.0089 + 0.5193*log(TVL) - 0.0985*(growth/100)",
};

export function clipGrowth(growth: number | null): number {
  if (growth === null || !Number.isFinite(growth)) return 0;
  return Math.max(-60, Math.min(120, growth));
}

export function features(row: TrainRow): [number, number, number] {
  return [1, Math.log(Math.max(row.tvl, 1)), clipGrowth(row.growthPct) / 100];
}

export function solve(matrix: number[][], vector: number[]): number[] {
  const n = vector.length;
  const a = matrix.map((row, index) => [...row, vector[index]!]);
  for (let column = 0; column < n; column++) {
    let pivot = column;
    for (let row = column + 1; row < n; row++) {
      if (Math.abs(a[row]![column]!) > Math.abs(a[pivot]![column]!)) pivot = row;
    }
    [a[column], a[pivot]] = [a[pivot]!, a[column]!];
    const divisor = a[column]![column]!;
    if (Math.abs(divisor) < 1e-12) throw new Error("Singular ridge system");
    for (let row = column + 1; row < n; row++) {
      const factor = a[row]![column]! / divisor;
      for (let k = column; k <= n; k++) a[row]![k]! -= factor * a[column]![k]!;
    }
  }
  const result = Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let value = a[row]![n]!;
    for (let column = row + 1; column < n; column++) value -= a[row]![column]! * result[column]!;
    result[row] = value / a[row]![row]!;
  }
  return result;
}

export function ridgeFit(X: number[][], y: number[], lambdas: number[]): number[] {
  const terms = X[0]!.length;
  const matrix = Array.from({ length: terms }, () => Array<number>(terms).fill(0));
  const vector = Array<number>(terms).fill(0);
  for (let row = 0; row < X.length; row++) {
    for (let left = 0; left < terms; left++) {
      vector[left]! += X[row]![left]! * y[row]!;
      for (let right = 0; right < terms; right++) matrix[left]![right]! += X[row]![left]! * X[row]![right]!;
    }
  }
  for (let term = 1; term < terms; term++) matrix[term]![term]! += lambdas[term - 1]!;
  return solve(matrix, vector);
}

export function fitValueModel(rows: TrainRow[]): FittedModel {
  const training = rows.filter((row) => row.mcap !== null && row.mcap > 0 && row.tvl > 0);
  const X = training.map(features);
  const y = training.map((row) => Math.log(row.mcap!));
  const beta = ridgeFit(X, y, [3, 30]);
  const [intercept, tvlCoef, growthCoef] = beta as [number, number, number];
  return {
    intercept,
    tvlCoef,
    growthCoef,
    ridgeLambda: { tvl: 3, growth: 30 },
    n: training.length,
    formula: `log(mcap) = ${intercept.toFixed(4)} + ${tvlCoef.toFixed(4)}*log(TVL) ${growthCoef < 0 ? "-" : "+"} ${Math.abs(growthCoef).toFixed(4)}*(growth/100)`,
  };
}

export function predictLogMcap(fitted: FittedModel, row: TrainRow): number {
  const f = features(row);
  return fitted.intercept + fitted.tvlCoef * f[1] + fitted.growthCoef * f[2];
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)]!;
}

export function medErr(yTrue: number[], yPred: number[]): number {
  return Math.exp(median(yTrue.map((value, index) => Math.abs(value - yPred[index]!))));
}

export function validateValueModel(rows: TrainRow[]): Validation {
  const training = rows.filter((row) => row.mcap !== null && row.mcap > 0 && row.tvl > 0);
  const flatPred = (trainRows: TrainRow[], row: TrainRow): number =>
    Math.log(row.tvl) + Math.log(median(trainRows.map((item) => item.mcap! / item.tvl)));
  const looErrors: number[] = [];
  const looFlatErrors: number[] = [];
  for (let heldOut = 0; heldOut < training.length; heldOut++) {
    const train = training.filter((_, index) => index !== heldOut);
    const row = training[heldOut]!;
    const fitted = fitValueModel(train);
    const actual = Math.log(row.mcap!);
    looErrors.push(Math.abs(actual - predictLogMcap(fitted, row)));
    looFlatErrors.push(Math.abs(actual - flatPred(train, row)));
  }
  const wf = (frac: number): { model: number; flat: number } => {
    const k = Math.floor(training.length * frac);
    const train = training.slice(0, k);
    const test = training.slice(k);
    const fitted = fitValueModel(train);
    const yTrue = test.map((row) => Math.log(row.mcap!));
    return {
      model: medErr(yTrue, test.map((row) => predictLogMcap(fitted, row))),
      flat: medErr(yTrue, test.map((row) => flatPred(train, row))),
    };
  };
  const wf50 = wf(0.5);
  const wf75 = wf(0.75);
  const wf5 = Array.from({ length: 5 }, (_, index) => wf((index + 1) / 6));
  return {
    wf50: wf50.model,
    wf50Flat: wf50.flat,
    wf75: wf75.model,
    wf75Flat: wf75.flat,
    wf5Median: median(wf5.map((result) => result.model)),
    wf5MedianFlat: median(wf5.map((result) => result.flat)),
    loo: Math.exp(median(looErrors)),
    looFlat: Math.exp(median(looFlatErrors)),
  };
}

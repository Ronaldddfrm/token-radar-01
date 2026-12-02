// Cross-sectional value fit using live-token protocols with positive market cap and TVL.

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

export function median(values: number[]): number {
  const ordered = [...values].sort((left, right) => left - right);
  return ordered[Math.floor(ordered.length / 2)]!;
}

export function solve(matrix: number[][], vector: number[]): number[] {
  const size = vector.length;
  const augmented = matrix.map((coefficients, index) => [...coefficients, vector[index]!]);
  for (let pivotColumn = 0; pivotColumn < size; pivotColumn++) {
    let pivotRow = pivotColumn;
    for (let candidate = pivotColumn + 1; candidate < size; candidate++) {
      if (Math.abs(augmented[candidate]![pivotColumn]!) > Math.abs(augmented[pivotRow]![pivotColumn]!)) {
        pivotRow = candidate;
      }
    }
    [augmented[pivotColumn], augmented[pivotRow]] = [augmented[pivotRow]!, augmented[pivotColumn]!];
    const pivot = augmented[pivotColumn]![pivotColumn]!;
    if (Math.abs(pivot) < 1e-12) throw new Error("Singular ridge system");
    for (let targetRow = pivotColumn + 1; targetRow < size; targetRow++) {
      const multiplier = augmented[targetRow]![pivotColumn]! / pivot;
      for (let column = pivotColumn; column <= size; column++) {
        augmented[targetRow]![column]! -= multiplier * augmented[pivotColumn]![column]!;
      }
    }
  }
  const solution = Array<number>(size).fill(0);
  for (let current = size - 1; current >= 0; current--) {
    let remainder = augmented[current]![size]!;
    for (let column = current + 1; column < size; column++) {
      remainder -= augmented[current]![column]! * solution[column]!;
    }
    solution[current] = remainder / augmented[current]![current]!;
  }
  return solution;
}

export function ridgeFit(X: number[][], y: number[], lambdas: number[]): number[] {
  const width = X[0]!.length;
  const gram = Array.from({ length: width }, () => Array<number>(width).fill(0));
  const moments = Array<number>(width).fill(0);
  X.forEach((observation, index) => {
    for (let row = 0; row < width; row++) {
      moments[row]! += observation[row]! * y[index]!;
      for (let column = 0; column < width; column++) {
        gram[row]![column]! += observation[row]! * observation[column]!;
      }
    }
  });
  lambdas.forEach((penalty, index) => {
    gram[index + 1]![index + 1]! += penalty;
  });
  return solve(gram, moments);
}

export function fitValueModel(rows: TrainRow[]): FittedModel {
  const sample = rows.filter((row) => row.mcap !== null && row.mcap > 0 && row.tvl > 0);
  const design = sample.map(features);
  const response = sample.map((row) => Math.log(row.mcap!));
  const [intercept, tvlCoef, growthCoef] = ridgeFit(design, response, [3, 30]) as [number, number, number];
  const direction = growthCoef < 0 ? "-" : "+";
  return {
    intercept,
    tvlCoef,
    growthCoef,
    ridgeLambda: { tvl: 3, growth: 30 },
    n: sample.length,
    formula: `log(mcap) = ${intercept.toFixed(4)} + ${tvlCoef.toFixed(4)}*log(TVL) ${direction} ${Math.abs(growthCoef).toFixed(4)}*(growth/100)`,
  };
}

export function predictLogMcap(fitted: FittedModel, row: TrainRow): number {
  const observation = features(row);
  return fitted.intercept + fitted.tvlCoef * observation[1] + fitted.growthCoef * observation[2];
}

export function medErr(yTrue: number[], yPred: number[]): number {
  const absoluteErrors = yTrue.map((actual, index) => Math.abs(actual - yPred[index]!));
  return Math.exp(median(absoluteErrors));
}

export function validateValueModel(rows: TrainRow[]): Validation {
  const sample = rows.filter((row) => row.mcap !== null && row.mcap > 0 && row.tvl > 0);
  const flatPrediction = (fitRows: TrainRow[], testRow: TrainRow): number => {
    const typicalRatio = median(fitRows.map((row) => row.mcap! / row.tvl));
    return Math.log(testRow.tvl) + Math.log(typicalRatio);
  };
  const modelErrors: number[] = [];
  const baselineErrors: number[] = [];
  sample.forEach((heldOut, omitted) => {
    const fitRows = sample.filter((_, index) => index !== omitted);
    const fitted = fitValueModel(fitRows);
    const actual = Math.log(heldOut.mcap!);
    modelErrors.push(Math.abs(actual - predictLogMcap(fitted, heldOut)));
    baselineErrors.push(Math.abs(actual - flatPrediction(fitRows, heldOut)));
  });
  const orderedSplit = (fraction: number): { model: number; flat: number } => {
    const boundary = Math.floor(sample.length * fraction);
    const fitRows = sample.slice(0, boundary);
    const testRows = sample.slice(boundary);
    const fitted = fitValueModel(fitRows);
    const actual = testRows.map((row) => Math.log(row.mcap!));
    const modelPredictions = testRows.map((row) => predictLogMcap(fitted, row));
    const baselinePredictions = testRows.map((row) => flatPrediction(fitRows, row));
    return { model: medErr(actual, modelPredictions), flat: medErr(actual, baselinePredictions) };
  };
  const halfway = orderedSplit(0.5);
  const threeQuarters = orderedSplit(0.75);
  const fiveSplits = Array.from({ length: 5 }, (_, index) => orderedSplit((index + 1) / 6));
  return {
    wf50: halfway.model,
    wf50Flat: halfway.flat,
    wf75: threeQuarters.model,
    wf75Flat: threeQuarters.flat,
    wf5Median: median(fiveSplits.map((split) => split.model)),
    wf5MedianFlat: median(fiveSplits.map((split) => split.flat)),
    loo: Math.exp(median(modelErrors)),
    looFlat: Math.exp(median(baselineErrors)),
  };
}

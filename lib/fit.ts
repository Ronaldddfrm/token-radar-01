// Fits only live-token protocols with mcap > 0 and TVL > 0: 128 rows in this
// snapshot, not the brief's stale 262. All fitting and validation is deterministic.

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
  n: number;
  intercept: number;
  tvlCoef: number;
  ridgeLambda: number;
  categoryEffects: Record<string, number>;
  globalMedianRatio: number;
  formula: string;
}

export interface Validation {
  walkForward: Array<{
    split: string;
    nTrain: number;
    nTest: number;
    modelX: number;
    flatX: number;
  }>;
  looModelX: number;
  looFlatX: number;
}

const LAMBDA_GRID = [3, 10, 30, 100];

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

function solveLinear(matrix: number[][], vector: number[]): number[] {
  const size = vector.length;
  const augmented = matrix.map((row, index) => [...row, vector[index]!]);
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row]![column]!) > Math.abs(augmented[pivot]![column]!)) pivot = row;
    }
    [augmented[column], augmented[pivot]] = [augmented[pivot]!, augmented[column]!];
    const divisor = augmented[column]![column]!;
    if (Math.abs(divisor) < 1e-12) throw new Error('Singular ridge normal equations');
    for (let row = column + 1; row < size; row += 1) {
      const factor = augmented[row]![column]! / divisor;
      for (let entry = column; entry <= size; entry += 1) {
        augmented[row]![entry]! - factor * augmented[column]![entry]!;
        augmented[row]![entry] = augmented[row]![entry]! - factor * augmented[column]![entry]!;
      }
    }
  }
  const solution = Array<number>(size).fill(0);
  for (let row = size - 1; row >= 0; row -= 1) {
    let value = augmented[row]![size]!;
    for (let column = row + 1; column < size; column += 1) {
      value -= augmented[row]![column]! * solution[column]!;
    }
    solution[row] = value / augmented[row]![row]!;
  }
  return solution;
}

function usableRows(rows: TrainRow[]): TrainRow[] {
  return rows.filter((row) =>
    Number.isFinite(row.tvl) && row.tvl > 0 &&
    row.mcap !== null && Number.isFinite(row.mcap) && row.mcap > 0,
  );
}

function design(row: TrainRow): [number, number] {
  return [1, Math.log(row.tvl)];
}

function fitFixed(train: TrainRow[], ridgeLambda: number): { intercept: number; tvlCoef: number } {
  const normal = Array.from({ length: 2 }, () => Array<number>(2).fill(0));
  const target = Array<number>(2).fill(0);
  for (const row of train) {
    const x = design(row);
    const y = Math.log(row.mcap!);
    for (let left = 0; left < 2; left += 1) {
      target[left]! + x[left]! * y;
      target[left] = target[left]! + x[left]! * y;
      for (let right = 0; right < 2; right += 1) {
        normal[left]![right] = normal[left]![right]! + x[left]! * x[right]!;
      }
    }
  }
  normal[1]![1]! += ridgeLambda;
  const [intercept, tvlCoef] = solveLinear(normal, target);
  return { intercept: intercept!, tvlCoef: tvlCoef! };
}

function innerLooError(train: TrainRow[], ridgeLambda: number): number {
  const errors: number[] = [];
  for (let heldOut = 0; heldOut < train.length; heldOut += 1) {
    const remaining = train.filter((_, index) => index !== heldOut);
    const model = fitFixed(remaining, ridgeLambda);
    errors.push(model.intercept + model.tvlCoef * Math.log(train[heldOut]!.tvl) - Math.log(train[heldOut]!.mcap!));
  }
  return Math.exp(median(errors.map(Math.abs)));
}

function flatPrediction(rows: TrainRow[], row: TrainRow): number {
  return Math.log(row.tvl) + Math.log(median(rows.map((item) => item.mcap! / item.tvl)));
}

function fold(errors: number[]): number {
  return Number(Math.exp(median(errors.map(Math.abs))).toFixed(3));
}

export function fitValueModel(rows: TrainRow[]): FittedModel {
  const train = usableRows(rows);
  if (train.length === 0) throw new Error('No live-token rows with positive mcap and TVL');
  let bestLambda = LAMBDA_GRID[0]!;
  let bestError = Number.POSITIVE_INFINITY;
  for (const ridgeLambda of LAMBDA_GRID) {
    const error = innerLooError(train, ridgeLambda);
    if (error < bestError) {
      bestLambda = ridgeLambda;
      bestError = error;
    }
  }
  const { intercept, tvlCoef } = fitFixed(train, bestLambda);
  return {
    n: train.length,
    intercept,
    tvlCoef,
    ridgeLambda: bestLambda,
    categoryEffects: {},
    globalMedianRatio: median(train.map((row) => row.mcap! / row.tvl)),
    formula: `log(mcap) = ${intercept.toFixed(4)} + ${tvlCoef.toFixed(4)}*log(TVL), ridge lambda ${bestLambda} tuned by inner leave-one-out over [3,10,30,100]`,
  };
}

export function predictLogMcap(model: FittedModel, row: TrainRow): number {
  if (!Number.isFinite(row.tvl) || row.tvl <= 0) return Math.log(1);
  return model.intercept + model.tvlCoef * Math.log(row.tvl);
}

export function validateValueModel(rows: TrainRow[]): Validation {
  const train = usableRows(rows);
  const dated = train
    .filter((row) => row.listedAt !== null)
    .sort((a, b) => a.listedAt!.localeCompare(b.listedAt!) || a.slug.localeCompare(b.slug));
  const walkForward = [0.5, 0.75].map((fraction) => {
    const cut = Math.floor(dated.length * fraction);
    const fitRows = dated.slice(0, cut);
    const testRows = dated.slice(cut);
    const model = fitValueModel(fitRows);
    return {
      split: `${Math.round(fraction * 100)}/${Math.round((1 - fraction) * 100)}`,
      nTrain: fitRows.length,
      nTest: testRows.length,
      modelX: fold(testRows.map((row) => predictLogMcap(model, row) - Math.log(row.mcap!))),
      flatX: fold(testRows.map((row) => flatPrediction(fitRows, row) - Math.log(row.mcap!))),
    };
  });
  const modelErrors: number[] = [];
  const flatErrors: number[] = [];
  for (let heldOut = 0; heldOut < train.length; heldOut += 1) {
    const row = train[heldOut]!;
    const remaining = train.filter((_, index) => index !== heldOut);
    const model = fitValueModel(remaining);
    modelErrors.push(predictLogMcap(model, row) - Math.log(row.mcap!));
    flatErrors.push(flatPrediction(remaining, row) - Math.log(row.mcap!));
  }
  return {
    walkForward,
    looModelX: fold(modelErrors),
    looFlatX: fold(flatErrors),
  };
}

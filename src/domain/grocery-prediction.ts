/**
 * MessMate Smart Grocery Prediction Engine
 * Rule-based forecasting for bachelor messes based on booked meal units, inventory on hand, and consumption rates.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

export interface GroceryStandardStaple {
  itemKey: string;
  itemName: string;
  unit: string;
  consumptionPerMealUnit: number; // in unit per 1.0 billable meal
  averageUnitPricePoisha: number; // approximate default price per unit
  safetyBufferPercent: number; // e.g. 10%
}

export const DEFAULT_BANGLA_MESS_STAPLES: GroceryStandardStaple[] = [
  {
    itemKey: 'rice',
    itemName: 'Rice (চাল)',
    unit: 'kg',
    consumptionPerMealUnit: 0.12, // 120 grams per meal unit
    averageUnitPricePoisha: 7500, // ৳75/kg
    safetyBufferPercent: 10,
  },
  {
    itemKey: 'lentils',
    itemName: 'Lentils (মসুর ডাল)',
    unit: 'kg',
    consumptionPerMealUnit: 0.03, // 30 grams per meal unit
    averageUnitPricePoisha: 14000, // ৳140/kg
    safetyBufferPercent: 15,
  },
  {
    itemKey: 'oil',
    itemName: 'Soybean Oil (সয়াবিন তেল)',
    unit: 'liter',
    consumptionPerMealUnit: 0.025, // 25ml per meal unit
    averageUnitPricePoisha: 19000, // ৳190/liter
    safetyBufferPercent: 10,
  },
  {
    itemKey: 'onion',
    itemName: 'Onion (পেঁয়াজ)',
    unit: 'kg',
    consumptionPerMealUnit: 0.035, // 35g per meal unit
    averageUnitPricePoisha: 9000, // ৳90/kg
    safetyBufferPercent: 10,
  },
  {
    itemKey: 'potato',
    itemName: 'Potato (আলু)',
    unit: 'kg',
    consumptionPerMealUnit: 0.045, // 45g per meal unit
    averageUnitPricePoisha: 5500, // ৳55/kg
    safetyBufferPercent: 10,
  },
  {
    itemKey: 'spices',
    itemName: 'Garlic & Ginger (আদা-রসুন)',
    unit: 'kg',
    consumptionPerMealUnit: 0.015,
    averageUnitPricePoisha: 22000, // ৳220/kg
    safetyBufferPercent: 10,
  },
  {
    itemKey: 'meat_or_fish',
    itemName: 'Chicken / Fish (মুরগি/মাছ)',
    unit: 'kg',
    consumptionPerMealUnit: 0.14, // 140g per meal unit
    averageUnitPricePoisha: 24000, // ৳240/kg
    safetyBufferPercent: 5,
  },
];

export interface PredictedGroceryItem {
  itemName: string;
  unit: string;
  requiredQuantity: number;
  availableStock: number;
  missingQuantity: number;
  suggestedPurchase: number;
  estimatedCostPoisha: number;
  confidence: 'high' | 'medium' | 'estimate';
}

export interface GroceryPredictionResult {
  expectedMealUnits: number;
  daysForecasted: number;
  items: PredictedGroceryItem[];
  totalEstimatedCostPoisha: number;
  reasoning: string;
}

/**
 * Generates transparent grocery predictions comparing required consumption against current inventory.
 */
export function predictGroceryRequirements(params: {
  expectedMealUnits: number;
  daysForecasted: number;
  currentInventory?: Record<string, number>; // itemKey -> current quantity in stock
  customStaples?: GroceryStandardStaple[];
}): GroceryPredictionResult {
  const { expectedMealUnits, daysForecasted, currentInventory = {} } = params;
  const staples = params.customStaples ?? DEFAULT_BANGLA_MESS_STAPLES;

  const items: PredictedGroceryItem[] = [];
  let totalEstimatedCostPoisha = 0;

  for (const staple of staples) {
    const rawRequired = expectedMealUnits * staple.consumptionPerMealUnit;
    const bufferMultiplier = 1 + staple.safetyBufferPercent / 100;
    const requiredWithBuffer = Number((rawRequired * bufferMultiplier).toFixed(2));

    const available = currentInventory[staple.itemKey] ?? 0;
    const missing = Math.max(0, Number((requiredWithBuffer - available).toFixed(2)));

    // Suggest purchase rounded to reasonable commercial increments (0.5 kg or 1 unit)
    const suggested = missing > 0 ? Math.ceil(missing * 2) / 2 : 0;
    const estimatedCostPoisha = Math.round(suggested * staple.averageUnitPricePoisha);

    totalEstimatedCostPoisha += estimatedCostPoisha;

    items.push({
      itemName: staple.itemName,
      unit: staple.unit,
      requiredQuantity: requiredWithBuffer,
      availableStock: available,
      missingQuantity: missing,
      suggestedPurchase: suggested,
      estimatedCostPoisha,
      confidence: expectedMealUnits > 20 ? 'high' : 'medium',
    });
  }

  return {
    expectedMealUnits,
    daysForecasted,
    items,
    totalEstimatedCostPoisha,
    reasoning: `Forecast based on ${expectedMealUnits} booked meal units across ${daysForecasted} days. Standard bachelor mess consumption rates applied with safety buffer.`,
  };
}

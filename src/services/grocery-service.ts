/**
 * MessMate Grocery & Kitchen Service
 * Manages bazar purchases, stock movements, low-stock notifications, and smart grocery forecasting.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { InventoryItem } from '../domain/types';
import { storage } from '../offline/storage';
import { predictGroceryRequirements, GroceryPredictionResult } from '../domain/grocery-prediction';

export const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'inv_1',
    mess_id: '11111111-1111-1111-1111-111111111111',
    name: 'Miniket Rice (মিনিকেট চাল)',
    category: 'Staples',
    current_quantity: 25.0,
    unit: 'kg',
    minimum_threshold: 5.0,
    last_purchase_price_poisha: 7500, // ৳75/kg
    updated_at: new Date().toISOString(),
  },
  {
    id: 'inv_2',
    mess_id: '11111111-1111-1111-1111-111111111111',
    name: 'Soybean Oil (সয়াবিন তেল)',
    category: 'Oils',
    current_quantity: 1.5, // Below 2.0 threshold!
    unit: 'liter',
    minimum_threshold: 2.0,
    last_purchase_price_poisha: 19000, // ৳190/liter
    updated_at: new Date().toISOString(),
  },
  {
    id: 'inv_3',
    mess_id: '11111111-1111-1111-1111-111111111111',
    name: 'Red Lentils (মসুর ডাল)',
    category: 'Grains',
    current_quantity: 3.5,
    unit: 'kg',
    minimum_threshold: 1.0,
    last_purchase_price_poisha: 14000,
    updated_at: new Date().toISOString(),
  },
  {
    id: 'inv_4',
    mess_id: '11111111-1111-1111-1111-111111111111',
    name: 'Deshi Onion (দেশি পেঁয়াজ)',
    category: 'Vegetables',
    current_quantity: 1.0, // Below 2.0 threshold!
    unit: 'kg',
    minimum_threshold: 2.0,
    last_purchase_price_poisha: 9000,
    updated_at: new Date().toISOString(),
  },
];

class GroceryService {
  async getInventory(messId: string): Promise<InventoryItem[]> {
    const cached = await storage.get<InventoryItem[]>(`inventory_${messId}`);
    return cached && cached.length > 0 ? cached : INITIAL_INVENTORY;
  }

  async getSmartPrediction(messId: string, expectedMealUnits: number = 40): Promise<GroceryPredictionResult> {
    const inventory = await this.getInventory(messId);
    const stockMap: Record<string, number> = {
      rice: inventory.find((i) => i.name.includes('Rice'))?.current_quantity || 0,
      oil: inventory.find((i) => i.name.includes('Oil'))?.current_quantity || 0,
      lentils: inventory.find((i) => i.name.includes('Lentils'))?.current_quantity || 0,
      onion: inventory.find((i) => i.name.includes('Onion'))?.current_quantity || 0,
    };

    return predictGroceryRequirements({
      expectedMealUnits,
      daysForecasted: 4,
      currentInventory: stockMap,
    });
  }

  async updateStock(
    messId: string,
    itemId: string,
    newQuantity: number
  ): Promise<InventoryItem | null> {
    const items = await this.getInventory(messId);
    const item = items.find((i) => i.id === itemId);
    if (!item) return null;

    item.current_quantity = Math.max(0, newQuantity);
    item.updated_at = new Date().toISOString();
    await storage.set(`inventory_${messId}`, items);
    return item;
  }
}

export const groceryService = new GroceryService();

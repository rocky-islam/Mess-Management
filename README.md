# MessMate
### Smart Bachelor Mess & Shared Living Management Mobile Application

> **Application Developer & Creator:** Md Rocky Islam  
> **Developer Website:** [https://mdrockyislam.vercel.app](https://mdrockyislam.vercel.app)  
> **Platform Version:** 1.0.0 (Production Release)  
> **Operating Environment:** React Native Expo (SDK 58), TypeScript (Strict), Supabase PostgreSQL

---

## 1. Project Vision & Architecture

**MessMate** is an enterprise-grade mobile application designed to eradicate calculation disputes, manual recordkeeping errors, and lack of transparency in bachelor messes, student hostels, and shared roommate accommodations.

### Key Architectural Pillars
- **Strict Monetary Precision:** All financial calculations, wallet balances, expenses, deposits, and meal rates are internally computed and stored as **integer Poisha** ($1\text{ BDT} = 100\text{ Poisha}$). This eliminates JavaScript floating-point representation drift.
- **Server-Authoritative Enforcement:** Meal booking deadlines (Breakfast, Lunch, Dinner in `Asia/Dhaka` timezone) are strictly verified. Members cannot toggle meals after cutoff times without an authorized Manager or Owner override.
- **Total Transparency & Auditability:** Every manager override requires a mandatory reason, records an append-only audit trail with exact server timestamps and old/new states, dispatches instant in-app/push notifications to all active mess members, and logs an announcement in the group conversation.
- **Offline-First Resilience:** Employs an offline mutation queue with idempotency keys (`mut_...`), persistent caching, and seamless background synchronization upon network recovery.
- **Future Next.js Web Compatibility:** All domain models, math engines, validation schemas (Zod), and business rules reside in platform-agnostic modules (`src/domain/`), ready for direct code reuse in a future Next.js web portal sharing the same Supabase database.

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Mobile Core** | React Native 0.88, Expo SDK 58, TypeScript (Strict), Expo Router v58 |
| **Backend & DB** | Supabase, PostgreSQL 15+, Row Level Security (RLS), Supabase Auth, Realtime |
| **State Management** | Zustand (UI & local tenancy), TanStack Query (Server state & cache invalidation) |
| **Offline Persistence** | AsyncStorage, custom Sync Queue Manager with idempotency keys |
| **Forms & Validation** | React Hook Form, Zod |
| **Design System** | Deep Green Accent (`#0F5132`), Soft Emerald surfaces, Light & Dark theme modes |
| **Localization (i18n)** | Bangla (বাংলা) and English (US), BDT (৳) currency formatting |
| **Hardware & Native** | Expo Print & Sharing (PDF statements), Image Picker & Camera, QR Code generation |
| **Automated Testing** | Vitest test runner (19 passing unit and integration tests) |

---

## 3. Core Modules & Capabilities

### 1. Meal Management System
- **Configurable Meal Units:** Breakfast (0.5 units), Lunch (1.0 unit), Dinner (1.0 unit), Special meals (1.5 units).
- **Automated Deadline Lock:** Morning and afternoon cutoff times (`22:00` prev night, `09:00`, `16:00`).
- **Manager Override System:** Allows Owners and Managers to force meal status ON/OFF for any member with a required reason. Automatically notifies all members.
- **Meal Rate Calculation Engine:**
  $$\text{Meal Rate} = \frac{\text{Total Approved Food Expenses}}{\text{Total Billable Meal Units}}$$
  $$\text{Member Food Cost} = \text{Member Meal Units} \times \text{Meal Rate}$$

### 2. Bazar & Kitchen Inventory
- **Itemized Bazar & Quick Entry:** Log purchases with quantity, unit price, and receipt photograph attachment.
- **Smart Grocery Prediction Engine:** Explains required grocery purchases based on booked meal units, standard bachelor mess consumption rates (Rice: 120g/unit, Oil: 25ml/unit, Lentils: 30g/unit, Onion: 35g/unit), and in-stock inventory buffers.
- **Low-Stock Alerts:** Automatic badges when essential staples fall below minimum thresholds.

### 3. Financial Management & Multi-Wallets
- **Dedicated Funds:** Cash in Hand, Bazar Fund (bKash/Nagad), Utility Reserve, Emergency Fund.
- **Double-Entry Accounting Integrity:** Asserts that multi-member ledger debits equal credits ($\sum\text{Debits} = \sum\text{Credits}$).
- **Smart Debt Settlement:** Greedy minimal bipartite cash-transfer algorithm that reduces complex web of member debts into the fewest possible direct peer-to-peer payments.
- **Mid-Month Joining & Exit Proration:** Calculates daily rent and shared utility distributions when members enter or leave mid-month.

### 4. Community & Notifications
- **Realtime Group Chat:** Live messaging with distinct system event notifications.
- **Notice Board:** Pin important announcements with expiry dates.
- **Interactive Polls:** Create polls, vote, and track live percentage outcomes.
- **Kitchen & Chore Rotas:** Assign shopping, cooking, and cleaning duties with due dates.
- **AI Mess Assistant:** Instant answers on monthly expenditures, top spenders, meal rates, and stock alerts.
- **Receipt OCR & Voice Entry:** Photo receipt verification and Bangla voice dictation parser.

---

## 4. Database Setup & Migrations

All SQL definitions are organized under `src/database/`:

1. **`src/database/schema.sql`**: Complete PostgreSQL tables, primary/foreign keys, check constraints, and performance indexes.
2. **`src/database/rls.sql`**: Strict multi-tenant Row Level Security policies ensuring zero cross-mess data leaks.
3. **`src/database/functions.sql`**: Stored procedures, triggers, and RPCs including `rpc_override_member_meal`.
4. **`src/database/seed.sql`**: Realistic seed data for development ("Dhanmondi Bachelor Haven", Dhaka) with active members, meal bookings, wallets, and inventory.

### To Apply to Supabase:
1. Go to your Supabase Project Dashboard -> **SQL Editor**.
2. Run `schema.sql`.
3. Run `rls.sql`.
4. Run `functions.sql`.
5. (Optional for testing) Run `seed.sql`.

---

## 5. Local Development Instructions

### Prerequisites
- Node.js 20+ (Node v25 verified)
- pnpm 12+ or npm 11+

### Quick Start
```bash
# 1. Clone repository and install dependencies
pnpm install

# 2. Configure environment
cp .env.example .env

# 3. Run Automated Tests
pnpm test

# 4. Run TypeScript Check
npx tsc --noEmit

# 5. Start Expo Development Server
npx expo start
```

Press `a` in the terminal to open in Android Emulator, or scan the QR code with Expo Go.

---

## 6. Android Production Build (EAS)

The application includes production EAS configuration in `eas.json`.

```bash
# Install EAS CLI globally if not already installed
npm install -g eas-cli

# Login to Expo Account
eas login

# Build Android Standalone APK (Preview / Testing)
eas build -p android --profile preview

# Build Android App Bundle (Google Play Store Release)
eas build -p android --profile production
```

---

## 7. Automated Test Suite Results

The platform has been rigorously tested using Vitest.

```
 RUN  v5.1.1 D:/Antigravity/Mess-Management

 ✓ test/domain.test.ts (13 tests) 19ms
   ✓ Currency & Precision Integer Poisha Engine (3)
   ✓ Meal Rate & Food Cost Engine (4)
   ✓ Smart Debt Settlement Engine (Minimal Cash Transfers) (2)
   ✓ Monthly Settlement Multi-Member Ledger Reconciliation (1)
   ✓ Member Proration Engine (Mid-Month Joining & Leaving) (2)
   ✓ Smart Grocery Prediction Engine (1)

 ✓ test/integration.test.ts (6 tests) 6ms
   ✓ SCENARIO 1: Member meal booking and manager override with full audit trail
   ✓ SCENARIO 2: Financial ledger, expenses and wallet debit integrity
   ✓ SCENARIO 3: Member deposit increases target wallet balance exactly once
   ✓ SCENARIO 4: Monthly settlement calculation and Smart Debt minimal transfers
   ✓ SCENARIO 5: Offline mutation queue handles idempotency and sync processing
   ✓ SCENARIO 6: QR code invitation generation and token validation

 Test Files  2 passed (2)
      Tests  19 passed (19)
   Duration  313ms
```

---

## 8. Developer Attribution & Contact

**MessMate** was designed and developed by:

**Md Rocky Islam**  
- **Personal Portfolio & Website:** [https://mdrockyislam.vercel.app](https://mdrockyislam.vercel.app)  
- **Role:** Lead Architect & Software Engineer  
- **Attribution Screen:** Accessible in-app from *Settings -> Developer Attribution* or *About MessMate*. Opens directly in the system's external web browser.

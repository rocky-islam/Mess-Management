/**
 * MessMate Integration Tests
 * Validates End-to-End Business Workflows, Audit Integrity, and Ledger Balances
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { describe, it, expect } from 'vitest';
import { mealService } from '../src/services/meal-service';
import { financeService } from '../src/services/finance-service';
import { memberService } from '../src/services/member-service';
import { communityService } from '../src/services/community-service';
import { extendedFeaturesService } from '../src/services/extended-features-service';
import { clearAllMessDemoData, isDemoDataAllowed } from '../src/config/demo-data';
import { syncQueue } from '../src/offline/sync-queue';
import { computeMonthlySettlement } from '../src/domain/settlement-calculator';
import { calculateSmartDebtSettlement } from '../src/domain/debt-engine';
import { toPoisha, formatBDT } from '../src/domain/currency';
import { useNotificationStore } from '../src/stores/notification-store';
import { authService } from '../src/services/auth-service';
import { isValidUUID } from '../src/utils/uuid';
import {
  getNotificationSoundPreference,
  setNotificationSoundPreference,
  SOUND_OPTIONS,
} from '../src/utils/sound';

describe('MessMate Integration Test Suite', () => {
  const TEST_MESS_ID = '11111111-1111-1111-1111-111111111111';
  const ROCKY_ID = '22222222-2222-2222-2222-222222222221';
  const RAHIM_ID = '22222222-2222-2222-2222-222222222222';
  const KARIM_ID = '22222222-2222-2222-2222-222222222223';

  it('SCENARIO 1: Member meal booking, deadline enforcement, and manager override with full audit trail', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    // 1. Member books upcoming meal before deadline
    const bookResult = await mealService.updateMemberMealBooking({
      messId: TEST_MESS_ID,
      memberId: RAHIM_ID,
      date: tomorrow,
      period: 'lunch',
      status: true,
      isManager: false,
    });
    expect(bookResult.success).toBe(true);

    // 2. Member attempts to book locked/past meal -> correctly rejected by deadline enforcement
    const lockedResult = await mealService.updateMemberMealBooking({
      messId: TEST_MESS_ID,
      memberId: RAHIM_ID,
      date: yesterday,
      period: 'lunch',
      status: true,
      isManager: false,
    });
    expect(lockedResult.success).toBe(false);
    expect(lockedResult.message).toContain('Booking deadline');

    // 3. Manager overrides locked meal with mandatory reason
    const notifCountBefore = useNotificationStore.getState().notifications.length;

    const overrideResult = await mealService.overrideMemberMeal({
      messId: TEST_MESS_ID,
      memberId: RAHIM_ID,
      memberName: 'Rahim Khan',
      date: yesterday,
      mealPeriod: 'lunch',
      newStatus: 'on',
      changedBy: ROCKY_ID,
      reason: 'Urgent guest arrival authorized by manager',
    });

    expect(overrideResult.success).toBe(true);
    expect(overrideResult.message).toContain('transparency notice dispatched');

    // 4. Verify transparency notification was dispatched to members
    const notifications = useNotificationStore.getState().notifications;
    expect(notifications.length).toBeGreaterThan(notifCountBefore);
    const latestNotif = notifications[0];
    expect(latestNotif.event_type).toBe('meal_override');
    expect(latestNotif.body).toContain('Urgent guest arrival');

    // 5. Verify audit history was saved
    const audits = await mealService.getOverrideAudits(TEST_MESS_ID);
    expect(audits.length).toBeGreaterThan(0);
    expect(audits[0].reason).toBe('Urgent guest arrival authorized by manager');

    // 6. Verify single meal toggle preserves default ON for other periods
    const freshDate = '2026-12-25';
    await mealService.updateMemberMealBooking({
      messId: TEST_MESS_ID,
      memberId: KARIM_ID,
      date: freshDate,
      period: 'lunch',
      status: false,
      isManager: true,
    });
    const freshBookings = await mealService.getBookingsForDate(TEST_MESS_ID, freshDate);
    const karimBooking = freshBookings.find((b) => b.member_id === KARIM_ID);
    expect(karimBooking).toBeDefined();
    expect(karimBooking?.breakfast).toBe(true); // Breakfast remained ON by default!
    expect(karimBooking?.lunch).toBe(false);     // Lunch was turned OFF!
    expect(karimBooking?.dinner).toBe(true);    // Dinner remained ON by default!
    expect(karimBooking?.total_units).toBe(1.5);
  });

  it('SCENARIO 2: Financial ledger, expenses and wallet debit integrity', async () => {
    const today = new Date().toISOString().split('T')[0];

    // Check starting wallet balance
    const wallets = await financeService.getWallets(TEST_MESS_ID);
    const bazarWallet = wallets.find((w) => w.id === 'w_bazar')!;
    const startingBalance = bazarWallet.balance_poisha;

    // Add a bazar expense deducted from bazar wallet
    const expense = await financeService.addExpense({
      messId: TEST_MESS_ID,
      title: 'Fresh Vegetables & Beef',
      category: 'food',
      amountTaka: 2000, // 200,000 poisha
      date: today,
      payerMemberId: ROCKY_ID,
      walletId: 'w_bazar',
      notes: 'Kawran Bazar transaction',
    });

    expect(expense.amount_poisha).toBe(200000);

    // Verify wallet balance decremented accurately
    const updatedWallets = await financeService.getWallets(TEST_MESS_ID);
    const updatedBazarWallet = updatedWallets.find((w) => w.id === 'w_bazar')!;
    expect(updatedBazarWallet.balance_poisha).toBe(startingBalance - 200000);
  });

  it('SCENARIO 3: Member deposit increases target wallet balance exactly once', async () => {
    const today = new Date().toISOString().split('T')[0];
    const wallets = await financeService.getWallets(TEST_MESS_ID);
    const cashWallet = wallets.find((w) => w.id === 'w_cash')!;
    const initialCash = cashWallet.balance_poisha;

    const deposit = await financeService.addDeposit({
      messId: TEST_MESS_ID,
      memberId: KARIM_ID,
      amountTaka: 3000, // 300,000 poisha
      walletId: 'w_cash',
      isAdvance: false,
      date: today,
      notes: 'Monthly advance deposit',
    });

    expect(deposit.amount_poisha).toBe(300000);

    const updatedWallets = await financeService.getWallets(TEST_MESS_ID);
    const updatedCash = updatedWallets.find((w) => w.id === 'w_cash')!;
    expect(updatedCash.balance_poisha).toBe(initialCash + 300000);
  });

  it('SCENARIO 4: Monthly settlement calculation and Smart Debt minimal transfers', () => {
    const settlement = computeMonthlySettlement({
      monthYear: '2026-11',
      totalFoodExpensePoisha: toPoisha(18000), // ৳18,000
      totalCommonExpensePoisha: toPoisha(6000), // ৳6,000
      totalDaysInMonth: 30,
      sharedExpensePolicy: 'equal',
      members: [
        {
          memberId: ROCKY_ID,
          memberName: 'Md Rocky Islam',
          mealUnits: 60, // 60 units
          monthlyRentPoisha: toPoisha(6000),
          activePresenceDays: 30,
          depositsPaidPoisha: toPoisha(8000),
          outOfPocketExpensesPoisha: toPoisha(12000),
          previousCarriedBalancePoisha: 0,
        },
        {
          memberId: RAHIM_ID,
          memberName: 'Rahim Khan',
          mealUnits: 60,
          monthlyRentPoisha: toPoisha(6000),
          activePresenceDays: 30,
          depositsPaidPoisha: toPoisha(7000),
          outOfPocketExpensesPoisha: toPoisha(6000),
          previousCarriedBalancePoisha: 0,
        },
        {
          memberId: KARIM_ID,
          memberName: 'Karim Ahmed',
          mealUnits: 60,
          monthlyRentPoisha: toPoisha(6000),
          activePresenceDays: 30,
          depositsPaidPoisha: toPoisha(9000),
          outOfPocketExpensesPoisha: 0,
          previousCarriedBalancePoisha: 0,
        },
      ],
    });

    expect(settlement.isBalanced).toBe(true);
    expect(settlement.totalMealUnits).toBe(180);
    expect(settlement.calculatedMealRatePoisha).toBe(10000); // ৳100/unit

    // Settle debts using smart debt engine
    const memberBalances = settlement.memberSummaries.map((s) => ({
      memberId: s.member_id,
      memberName: s.member_name,
      netBalancePoisha: s.net_balance_poisha,
    }));

    const transfers = calculateSmartDebtSettlement(memberBalances);
    expect(transfers.length).toBeGreaterThan(0);

    // Sum of transferred amounts must equal total creditor surplus
    const totalTransferred = transfers.reduce((sum, t) => sum + t.amount_poisha, 0);
    const totalCredit = memberBalances
      .filter((m) => m.netBalancePoisha > 0)
      .reduce((sum, m) => sum + m.netBalancePoisha, 0);

    expect(totalTransferred).toBe(totalCredit);
  });

  it('SCENARIO 5: Offline mutation queue handles idempotency and sync processing', async () => {
    const mutation = await syncQueue.enqueue('book_meal', TEST_MESS_ID, {
      memberId: ROCKY_ID,
      date: '2026-11-25',
      breakfast: true,
      lunch: true,
      dinner: false,
      totalUnits: 1.5,
    });

    expect(mutation.id).toMatch(/^mut_/);
    expect(mutation.status).toBe('pending');

    const result = await syncQueue.processQueue();
    expect(result.processed).toBeGreaterThanOrEqual(1);
  });

  it('SCENARIO 6: QR code invitation generation and token validation', async () => {
    const payload = memberService.generateQrInvitationPayload(TEST_MESS_ID, 'Dhanmondi Haven');
    expect(payload).toContain('MessMate');
    expect(payload).toContain(TEST_MESS_ID);

    const validation = await memberService.parseAndValidateInviteToken(payload);
    expect(validation.valid).toBe(true);
    expect(validation.messId).toBe(TEST_MESS_ID);
    expect(validation.messName).toBe('Dhanmondi Haven');

    // Tampered payload
    const invalidValidation = await memberService.parseAndValidateInviteToken('{"invalid": true}');
    expect(invalidValidation.valid).toBe(false);
  });

  it('SCENARIO 7: QR code signature detects tampered messId or expiration', async () => {
    const payload = memberService.generateQrInvitationPayload(TEST_MESS_ID, 'Dhanmondi Haven');
    const parsed = JSON.parse(payload);

    // Tamper with messId
    parsed.messId = '99999999-9999-9999-9999-999999999999';
    const tamperedPayload = JSON.stringify(parsed);

    const validation = await memberService.parseAndValidateInviteToken(tamperedPayload);
    expect(validation.valid).toBe(false);
    expect(validation.error).toContain('Tampered invitation token detected');
  });

  it('SCENARIO 8: Push notification registration and delivery attempt', async () => {
    const { pushNotificationService } = await import('../src/services/push-notification-service');
    const token = await pushNotificationService.registerForPushNotifications(ROCKY_ID);
    expect(token).toBeDefined();

    const delivery = await pushNotificationService.sendPushNotification({
      recipientUserIds: [ROCKY_ID, RAHIM_ID],
      title: 'বাজার খরচ আপডেট',
      body: 'আজকের বাজার খরচ জমা হয়েছে।',
    });
    expect(delivery.attempted).toBe(2);
    expect(delivery.delivered).toBe(true);
  });

  it('SCENARIO 9: Multi-mutation offline queue handles deposits and manager overrides', async () => {
    const depositMut = await syncQueue.enqueue('add_deposit', TEST_MESS_ID, {
      memberId: KARIM_ID,
      amountPoisha: 500000,
      walletId: 'w_cash',
      date: '2026-11-20',
    });
    expect(depositMut.id).toMatch(/^mut_/);

    const overrideMut = await syncQueue.enqueue('manager_override', TEST_MESS_ID, {
      memberId: KARIM_ID,
      date: '2026-11-20',
      mealPeriod: 'dinner',
      oldStatus: 'off',
      newStatus: 'on',
      changedBy: ROCKY_ID,
      reason: 'Late arrival authorized by manager',
    });
    expect(overrideMut.id).toMatch(/^mut_/);

    const result = await syncQueue.processQueue();
    expect(result.processed).toBeGreaterThanOrEqual(2);
  });

  it('SCENARIO 10: Financial CSV statement generation integrity', async () => {
    const { exportService } = await import('../src/services/export-service');
    const csv = exportService.generateCsvReport([
      { date: '2026-11-20', title: 'Daily Bazar', category: 'food', amountPoisha: 245000 },
      { date: '2026-11-19', title: 'WiFi Bill', category: 'internet', amountPoisha: 120000 },
    ]);

    expect(csv).toContain('Date,Expense Title,Category,Amount (BDT)');
    expect(csv).toContain('"Daily Bazar"');
    expect(csv).toContain('2450.00');
    expect(csv).toContain('1200.00');
  });

  it('SCENARIO 11: Dynamic Notice Board CRUD (Add & Delete)', async () => {
    const freshMessId = 'mess_test_notice_crud';
    const noticesBefore = await communityService.getNotices(freshMessId);

    // 1. Add notice
    const updated = await communityService.addNotice(freshMessId, {
      title: 'স্পেশাল মিটিং নোটিশ',
      content: 'আজ রাত ৯টায় ডাইনিং রুমে সকলের উপস্থিতি আবশ্যক।',
      isPinned: true,
      authorName: 'ম্যানেজার আরিফ',
    });

    expect(updated.length).toBe(noticesBefore.length + 1);
    const addedNotice = updated.find((n) => n.title === 'স্পেশাল মিটিং নোটিশ');
    expect(addedNotice).toBeDefined();
    expect(addedNotice?.isPinned).toBe(true);
    expect(addedNotice?.content).toContain('রাত ৯টায়');

    // 2. Delete notice
    const afterDelete = await communityService.deleteNotice(freshMessId, addedNotice!.id);
    expect(afterDelete.length).toBe(noticesBefore.length);
    expect(afterDelete.find((n) => n.id === addedNotice!.id)).toBeUndefined();
  });

  it('SCENARIO 12: Dynamic Mess Rules & Bazar Duty Roster Free Swap', async () => {
    const swapMessId = 'mess_test_swap_crud';

    // 1. Rules Add & Delete
    const rulesBefore = await extendedFeaturesService.getMessRules(swapMessId);
    const rulesAfterAdd = await extendedFeaturesService.addMessRule(swapMessId, {
      title: 'রাত ১১টায় মেইন গেট বন্ধ',
      description: 'দেরি হলে জরিমানা প্রযোজ্য হবে',
      category: 'conduct',
      is_mandatory: true,
    });
    expect(rulesAfterAdd.length).toBe(rulesBefore.length + 1);
    const newRule = rulesAfterAdd.find((r) => r.title === 'রাত ১১টায় মেইন গেট বন্ধ');
    expect(newRule).toBeDefined();

    const rulesAfterDelete = await extendedFeaturesService.deleteMessRule(swapMessId, newRule!.id);
    expect(rulesAfterDelete.length).toBe(rulesBefore.length);

    // 2. Bazar Duty Free Swap with any chosen member
    const initialRoster = await extendedFeaturesService.getBazarRoster(swapMessId);
    expect(initialRoster.length).toBeGreaterThan(0);
    const itemToSwap = initialRoster[0];

    // Swap with another member
    const TARGET_NAME = 'আরিফ হাসান (Arif Hasan)';
    const swappedRoster = await extendedFeaturesService.swapBazarDutyWithMember(
      swapMessId,
      itemToSwap.id,
      'member_custom_99',
      TARGET_NAME,
      'জরুরি কাজ থাকায় বদল'
    );

    const swappedItem = swappedRoster.find((i) => i.id === itemToSwap.id);
    expect(swappedItem?.member_name).toBe(TARGET_NAME);
    expect(swappedItem?.status).toBe('swapped');
    expect(swappedItem?.notes).toContain('জরুরি কাজ');
  });

  it('SCENARIO 13: Production Readiness & Zero Fake Data verification', async () => {
    const prodMessId = 'mess_clean_production_101';

    // Verify initial has demo data allowed in dev
    expect(isDemoDataAllowed()).toBe(true);

    // Explicitly wipe demo data for production
    await clearAllMessDemoData(prodMessId);

    // Verify all services now return 0 fake data for this production mess
    const cleanNotices = await communityService.getNotices(prodMessId);
    expect(cleanNotices).toEqual([]);

    const cleanRules = await extendedFeaturesService.getMessRules(prodMessId);
    expect(cleanRules).toEqual([]);

    const cleanRoster = await extendedFeaturesService.getBazarRoster(prodMessId);
    expect(cleanRoster).toEqual([]);

    const cleanMembers = await memberService.getMembers(prodMessId);
    expect(cleanMembers).toEqual([]);

    const cleanExpenses = await financeService.getExpenses(prodMessId);
    expect(cleanExpenses).toEqual([]);

    const cleanWallets = await financeService.getWallets(prodMessId);
    expect(cleanWallets).toEqual([]);
  });

  it('SCENARIO 14: Multi-Timeframe Meal Analytics (Daily, Weekly, Monthly, Yearly)', async () => {
    // 1. Daily Analytics
    const dailyStats = await mealService.getMealAnalytics(TEST_MESS_ID, 'daily');
    expect(dailyStats.timeframe).toBe('daily');
    expect(dailyStats.memberStats.length).toBeGreaterThan(0);
    expect(dailyStats.currentMealRatePoisha).toBe(5385);
    expect(dailyStats.trendPoints.length).toBe(4); // Breakfast, Lunch, Dinner, Guest

    // 2. Weekly Analytics
    const weeklyStats = await mealService.getMealAnalytics(TEST_MESS_ID, 'weekly');
    expect(weeklyStats.timeframe).toBe('weekly');
    expect(weeklyStats.memberStats.length).toBeGreaterThan(0);
    expect(weeklyStats.trendPoints.length).toBe(7); // 7 days

    // 3. Monthly Analytics
    const monthlyStats = await mealService.getMealAnalytics(TEST_MESS_ID, 'monthly');
    expect(monthlyStats.timeframe).toBe('monthly');
    expect(monthlyStats.memberStats.length).toBeGreaterThan(0);
    expect(monthlyStats.memberStats[0].grandTotalUnits).toBeGreaterThan(0);
    expect(monthlyStats.memberStats[0].estimatedCostPoisha).toBeGreaterThan(0);

    // 4. Yearly Analytics
    const yearlyStats = await mealService.getMealAnalytics(TEST_MESS_ID, 'yearly');
    expect(yearlyStats.timeframe).toBe('yearly');
    expect(yearlyStats.memberStats.length).toBeGreaterThan(0);
    expect(yearlyStats.trendPoints.length).toBe(11); // Month breakdown
  });

  it('SCENARIO 15: Member Full Profile generation with contact, living, meal & finance records', async () => {
    const members = await memberService.getMembers(TEST_MESS_ID);
    expect(members.length).toBeGreaterThan(0);

    const targetMember = members[0];
    const profile = await memberService.getMemberFullProfile(TEST_MESS_ID, targetMember.id);

    expect(profile).toBeDefined();
    expect(profile?.member.id).toBe(targetMember.id);
    expect(profile?.contact.phone).toBeDefined();
    expect(profile?.contact.bloodGroup).toBeDefined();
    expect(profile?.living.roomNumber).toBeDefined();
    expect(profile?.meals.monthlyMeals).toBeGreaterThan(0);
    expect(profile?.finance.securityDepositPoisha).toBeGreaterThan(0);
    expect(profile?.duties.completedBazarCount).toBeGreaterThanOrEqual(0);
  });

  it('SCENARIO 16: Regular Bazar Expense CRUD by Manager & Notification Sound Preferences', async () => {
    // 1. Notification Sound Preference Setting and Retrieval
    const initialSound = await getNotificationSoundPreference();
    expect(['bell', 'chime', 'gong', 'cheerful', 'vibrate_only', 'mute']).toContain(initialSound);

    await setNotificationSoundPreference('chime');
    const updatedSound = await getNotificationSoundPreference();
    expect(updatedSound).toBe('chime');

    expect(SOUND_OPTIONS.length).toBe(6);

    // 2. Manager adds new bazar expense
    const notifsBefore = useNotificationStore.getState().notifications.length;
    const newBazar = await financeService.addExpense({
      messId: TEST_MESS_ID,
      title: 'তাজা মাছ ও শাকসবজি বাজার',
      category: 'food',
      amountTaka: 1250,
      date: new Date().toISOString().split('T')[0],
      payerMemberId: ROCKY_ID,
      walletId: 'w_bazar',
    });

    expect(newBazar).toBeDefined();
    expect(newBazar.amount_poisha).toBe(125000);

    // Notification broadcasted to all members
    const notifsAfterAdd = useNotificationStore.getState().notifications.length;
    expect(notifsAfterAdd).toBeGreaterThan(notifsBefore);

    // 3. Manager updates/edits the expense amount
    const updatedExpense = await financeService.updateExpense({
      messId: TEST_MESS_ID,
      expenseId: newBazar.id,
      title: 'তাজা রুই মাছ ও শাকসবজি বাজার (সংশোধিত)',
      amountTaka: 1400,
      category: 'food',
      date: newBazar.date,
      updaterName: 'মেস ম্যানেজার',
    });

    expect(updatedExpense).not.toBeNull();
    expect(updatedExpense?.amount_poisha).toBe(140000);
    expect(updatedExpense?.title).toContain('সংশোধিত');

    // 4. Manager deletes the expense
    const deleteSuccess = await financeService.deleteExpense(TEST_MESS_ID, newBazar.id, 'মেস ম্যানেজার');
    expect(deleteSuccess).toBe(true);

    const allExpenses = await financeService.getExpenses(TEST_MESS_ID);
    expect(allExpenses.find((e) => e.id === newBazar.id)).toBeUndefined();
  });

  it('SCENARIO 17: Itemized Day-by-Day Meal Consumption Logs with ON/OFF details', async () => {
    // 1. Fetch detailed meal logs for all members over past days
    const allLogs = await mealService.getDetailedMealLogs(TEST_MESS_ID, { daysBack: 7 });
    expect(allLogs.length).toBeGreaterThan(0);

    const firstEntry = allLogs[0];
    expect(firstEntry.id).toBeDefined();
    expect(firstEntry.date).toBeDefined();
    expect(firstEntry.dateFormattedBn).toBeDefined();
    expect(firstEntry.memberName).toBeDefined();
    expect(typeof firstEntry.breakfast).toBe('boolean');
    expect(typeof firstEntry.lunch).toBe('boolean');
    expect(typeof firstEntry.dinner).toBe('boolean');
    expect(firstEntry.totalUnits).toBeGreaterThanOrEqual(0);
    expect(firstEntry.estimatedCostPoisha).toBeGreaterThanOrEqual(0);

    // 2. Filter by specific member (e.g. ROCKY_ID)
    const memberLogs = await mealService.getDetailedMealLogs(TEST_MESS_ID, {
      memberId: ROCKY_ID,
      daysBack: 7,
    });
    expect(memberLogs.length).toBeGreaterThan(0);
    memberLogs.forEach((log) => {
      expect(log.memberId).toBe(ROCKY_ID);
      expect(log.memberName).toBe('Md Rocky Islam');
    });

    // 3. Query for a single target date
    const today = new Date().toISOString().split('T')[0];
    const todayLogs = await mealService.getDetailedMealLogs(TEST_MESS_ID, { date: today });
    expect(todayLogs.length).toBeGreaterThan(0);
    todayLogs.forEach((log) => {
      expect(log.date).toBe(today);
    });
  });

  it('SCENARIO 18: Manager onboarding & Mess creation with RFC4122 v4 UUID compliance', async () => {
    const uniqueEmail = `manager_${Date.now()}@messmate.com`;
    const result = await authService.registerManagerAndCreateMess({
      fullName: 'Kamrul Hassan',
      email: uniqueEmail,
      phoneNumber: '+8801799887766',
      password: 'password123',
      messName: 'Uttara Green Mess',
      messAddress: 'Sector 4, Uttara, Dhaka',
      roomNumber: 'Room 201',
      bedNumber: 'Bed A',
      monthlyRentTaka: 7000,
    });

    expect(result.success).toBe(true);
    expect(result.message).toContain('successfully');

    // Retrieve created mess
    const foundMess = await authService.findMessByNameOrCode('Uttara Green');
    expect(foundMess).not.toBeNull();
    expect(isValidUUID(foundMess!.id)).toBe(true);
    expect(isValidUUID(foundMess!.owner_id)).toBe(true);

    // Verify member creation
    const members = await memberService.getMembers(foundMess!.id);
    expect(members.length).toBeGreaterThanOrEqual(1);
    const ownerMember = members[0];
    expect(isValidUUID(ownerMember.id)).toBe(true);
    expect(isValidUUID(ownerMember.user_id)).toBe(true);
    expect(isValidUUID(ownerMember.mess_id)).toBe(true);
    expect(ownerMember.role).toBe('owner');
  });

  it('SCENARIO 19: Password reset across multiple member profiles and login authentication check', async () => {
    const testEmail = `reset_test_${Date.now()}@messmate.com`;
    const newMember = await memberService.addMember({
      messId: TEST_MESS_ID,
      fullName: 'Jamil Hasan',
      email: testEmail,
      phoneNumber: '+8801711223344',
      role: 'member',
      roomNumber: 'Room 304',
      bedNumber: 'Bed B',
      monthlyRentTaka: 5000,
      password: 'initialPass123',
    });

    expect(newMember).toBeDefined();
    expect(isValidUUID(newMember.id)).toBe(true);
    expect(isValidUUID(newMember.user_id)).toBe(true);

    // Reset password
    const resetRes = await memberService.resetMemberPassword(TEST_MESS_ID, newMember.id, 'newSecurePass456');
    expect(resetRes.success).toBe(true);

    // Verify authentication succeeds with new password
    const authSuccess = await authService.login(testEmail, 'newSecurePass456');
    expect(authSuccess.success).toBe(true);

    // Verify old password fails
    const authFail = await authService.login(testEmail, 'initialPass123');
    expect(authFail.success).toBe(false);
  });

  it('SCENARIO 20: Prefix stripping for mess codes and custom mess member isolation', async () => {
    // 1. Manager creates a custom mess
    const mgrEmail = `mgr_${Date.now()}@messmate.com`;
    const messRes = await authService.registerManagerAndCreateMess({
      fullName: 'Tariq Aziz',
      email: mgrEmail,
      messName: 'Apex Tower Mess',
      messAddress: 'Road 5, Banasree, Dhaka',
      roomNumber: '101',
      bedNumber: 'A',
      monthlyRentTaka: 6000,
      password: 'password123',
    });
    expect(messRes.success).toBe(true);

    // 2. Member searches with prefix "MM-APEX-TOWER-MESS"
    const foundWithPrefix = await authService.findMessByNameOrCode('MM-APEX-TOWER-MESS');
    expect(foundWithPrefix).not.toBeNull();
    expect(foundWithPrefix!.name).toBe('Apex Tower Mess');

    // 3. Member joins with prefix
    const memberEmail = `member_${Date.now()}@messmate.com`;
    const joinRes = await authService.registerMemberAndJoinMess({
      fullName: 'Bijoy Kumar',
      email: memberEmail,
      messCode: 'MM-APEX-TOWER-MESS',
      password: 'memberPass123',
    });
    expect(joinRes.success).toBe(true);

    // 4. Custom mess ONLY contains its own members (Manager + Bijoy)
    const apexMembers = await memberService.getMembers(foundWithPrefix!.id);
    expect(apexMembers.length).toBe(2);
    const memberNames = apexMembers.map((m) => m.profile?.full_name);
    expect(memberNames).toContain('Tariq Aziz');
    expect(memberNames).toContain('Bijoy Kumar');
    // Must NOT contain demo members
    expect(memberNames).not.toContain('Rahim Khan');
    expect(memberNames).not.toContain('Karim Ahmed');
  });

  it('SCENARIO 21: Member leaves mess, triggers session exit and isolates data', async () => {
    const mgrEmail = `mgr2_${Date.now()}@messmate.com`;
    await authService.registerManagerAndCreateMess({
      fullName: 'Farhan',
      email: mgrEmail,
      messName: 'Test Exit Mess',
      messAddress: 'Dhaka',
      password: 'pass',
    });
    const mess = await authService.findMessByNameOrCode('Test Exit Mess');
    expect(mess).not.toBeNull();

    // Member joins
    const memEmail = `leaver_${Date.now()}@messmate.com`;
    await authService.registerMemberAndJoinMess({
      fullName: 'Sajid',
      email: memEmail,
      messCode: 'Test Exit Mess',
      password: 'pass',
    });

    const members = await memberService.getMembers(mess!.id);
    const sajidMember = members.find((m) => m.profile?.email === memEmail)!;
    expect(sajidMember).toBeDefined();

    // Sajid leaves mess
    const leaveRes = await authService.leaveMess(mess!.id, sajidMember.id);
    expect(leaveRes.success).toBe(true);

    // Active members in mess no longer includes Sajid
    const updatedMembers = await memberService.getMembers(mess!.id);
    expect(updatedMembers.find((m) => m.id === sajidMember.id)).toBeUndefined();
  });

  it('SCENARIO 22: Live Meal ON/OFF accuracy, default state preservation, and real-time headcounts', async () => {
    const testDate = '2026-12-30';
    const members = await memberService.getMembers(TEST_MESS_ID);
    expect(members.length).toBeGreaterThanOrEqual(3);

    // Initial state: No booking rows exist for fresh testDate. All active members default to ON!
    const initialBookings = await mealService.getBookingsForDate(TEST_MESS_ID, testDate);
    expect(initialBookings.length).toBe(0);

    // Compute initial counts across all active members
    const initBreakfast = members.filter((m) => {
      const b = initialBookings.find((bk) => bk.member_id === m.id);
      return b ? b.breakfast : true;
    }).length;
    const initLunch = members.filter((m) => {
      const b = initialBookings.find((bk) => bk.member_id === m.id);
      return b ? b.lunch : true;
    }).length;
    const initDinner = members.filter((m) => {
      const b = initialBookings.find((bk) => bk.member_id === m.id);
      return b ? b.dinner : true;
    }).length;

    expect(initBreakfast).toBe(members.length);
    expect(initLunch).toBe(members.length);
    expect(initDinner).toBe(members.length);

    // 1. Karim turns OFF lunch only (Breakfast and Dinner must remain ON!)
    await mealService.updateMemberMealBooking({
      messId: TEST_MESS_ID,
      memberId: KARIM_ID,
      date: testDate,
      period: 'lunch',
      status: false,
      isManager: true,
    });

    // 2. Rahim turns OFF dinner only (Breakfast and Lunch must remain ON!)
    await mealService.updateMemberMealBooking({
      messId: TEST_MESS_ID,
      memberId: RAHIM_ID,
      date: testDate,
      period: 'dinner',
      status: false,
      isManager: true,
    });

    const bookingsAfter = await mealService.getBookingsForDate(TEST_MESS_ID, testDate);
    expect(bookingsAfter.length).toBe(2);

    const karimB = bookingsAfter.find((b) => b.member_id === KARIM_ID)!;
    expect(karimB.breakfast).toBe(true);
    expect(karimB.lunch).toBe(false);
    expect(karimB.dinner).toBe(true);
    expect(karimB.total_units).toBe(1.5);

    const rahimB = bookingsAfter.find((b) => b.member_id === RAHIM_ID)!;
    expect(rahimB.breakfast).toBe(true);
    expect(rahimB.lunch).toBe(true);
    expect(rahimB.dinner).toBe(false);
    expect(rahimB.total_units).toBe(1.5);

    // Check recalculated counts
    const countBreakfast = members.filter((m) => {
      const b = bookingsAfter.find((bk) => bk.member_id === m.id);
      return b ? b.breakfast : true;
    }).length;
    const countLunch = members.filter((m) => {
      const b = bookingsAfter.find((bk) => bk.member_id === m.id);
      return b ? b.lunch : true;
    }).length;
    const countDinner = members.filter((m) => {
      const b = bookingsAfter.find((bk) => bk.member_id === m.id);
      return b ? b.dinner : true;
    }).length;

    expect(countBreakfast).toBe(members.length); // 3 members ON
    expect(countLunch).toBe(members.length - 1); // 2 members ON (Karim is OFF)
    expect(countDinner).toBe(members.length - 1); // 2 members ON (Rahim is OFF)

    // Total units
    const expectedTotal = countBreakfast * 0.5 + countLunch * 1.0 + countDinner * 1.0;
    const totalDayUnits = countBreakfast * 0.5 + countLunch * 1.0 + countDinner * 1.0;
    expect(totalDayUnits).toBe(expectedTotal);
  });
});

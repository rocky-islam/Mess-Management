/**
 * MessMate Statement Export & PDF Service
 * Generates official PDF monthly statements and CSV/Excel exports using expo-print and expo-sharing.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatBDT } from '../domain/currency';
import { financeService } from './finance-service';

class ExportService {
  /**
   * Generates a clean PDF statement for the mess month.
   */
  async generatePdfMonthlyStatement(params: {
    messName: string;
    monthYear: string;
    totalFoodExpensePoisha: number;
    totalMealUnits: number;
    mealRatePoisha: number;
    members?: Array<{
      name: string;
      meals: number;
      foodCost: string;
      utilityRent: string;
      totalPaid: string;
      netBalance: string;
    }>;
  }): Promise<string> {
    const { messName, monthYear, totalFoodExpensePoisha, totalMealUnits, mealRatePoisha, members } = params;

    const memberRows = (members && members.length > 0)
      ? members.map((m) => `
          <tr>
            <td>${m.name}</td>
            <td>${m.meals.toFixed(1)}</td>
            <td>${m.foodCost}</td>
            <td>${m.utilityRent}</td>
            <td>${m.totalPaid}</td>
            <td style="font-weight: bold;">${m.netBalance}</td>
          </tr>
        `).join('')
      : `
          <tr>
            <td colspan="6" style="text-align: center; color: #6b7280; padding: 16px;">কোনো সদস্যের রেকর্ড পাওয়া যায়নি</td>
          </tr>
        `;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>MessMate Statement - ${monthYear}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 24px; color: #1f2937; }
            .header { text-align: center; border-bottom: 2px solid #0F5132; padding-bottom: 16px; margin-bottom: 20px; }
            .brand { color: #0F5132; font-size: 26px; font-weight: bold; margin: 0; }
            .sub { color: #6b7280; font-size: 14px; margin-top: 4px; }
            .summary-box { background: #F8FAF9; border: 1px solid #E5E7EB; border-radius: 8px; padding: 16px; margin-bottom: 20px; }
            .row { display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 14px; }
            .bold { font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
            th, td { border: 1px solid #E5E7EB; padding: 10px; text-align: left; }
            th { background: #0F5132; color: #FFFFFF; }
            tr:nth-child(even) { background: #FAFAFA; }
            .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #9CA3AF; border-top: 1px solid #E5E7EB; padding-top: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 class="brand">MessMate</h1>
            <div class="sub">${messName} — Monthly Audit Statement (${monthYear})</div>
          </div>

          <div class="summary-box">
            <div class="row"><span>Total Food & Bazar Expense:</span><span class="bold">${formatBDT(totalFoodExpensePoisha)}</span></div>
            <div class="row"><span>Total Billable Meal Units:</span><span class="bold">${totalMealUnits} Units</span></div>
            <div class="row"><span>Final Meal Rate:</span><span class="bold">${formatBDT(mealRatePoisha)} / Unit</span></div>
          </div>

          <h3>Member Account Breakdown</h3>
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Meals</th>
                <th>Food Cost</th>
                <th>Utility & Rent</th>
                <th>Total Paid</th>
                <th>Net Balance</th>
              </tr>
            </thead>
            <tbody>
              ${memberRows}
            </tbody>
          </table>

          <div class="footer">
            Generated securely by MessMate Mobile Application.<br/>
            Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
          </div>
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({ html: htmlContent });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
    return uri;
  }

  /**
   * Generates an official, printable Member Monthly Mess Slip (ব্যক্তিগত মাসিক হিসাব স্লিপ) PDF.
   */
  async generateMemberMonthlySlipPdf(params: {
    messName: string;
    monthYear: string;
    memberName: string;
    memberRole: string;
    roomBed: string;
    phone: string;
    mealUnits: number;
    mealRatePoisha: number;
    foodCostPoisha: number;
    rentPoisha: number;
    wifiPoisha: number;
    electricityPoisha: number;
    gasPoisha: number;
    buaPoisha: number;
    otherPoisha: number;
    totalUtilityPoisha: number;
    totalChargePoisha: number;
    totalPaidPoisha: number;
    netBalancePoisha: number;
    isSurplus: boolean;
  }): Promise<string> {
    const {
      messName,
      monthYear,
      memberName,
      memberRole,
      roomBed,
      phone,
      mealUnits,
      mealRatePoisha,
      foodCostPoisha,
      rentPoisha,
      wifiPoisha,
      electricityPoisha,
      gasPoisha,
      buaPoisha,
      otherPoisha,
      totalUtilityPoisha,
      totalChargePoisha,
      totalPaidPoisha,
      netBalancePoisha,
      isSurplus,
    } = params;

    const formatTaka = (poisha: number) => `৳${(poisha / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Mess Slip - ${memberName} - ${monthYear}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 24px; color: #1f2937; background: #ffffff; }
            .slip-container { border: 2px solid #0F5132; border-radius: 12px; padding: 24px; max-width: 600px; margin: 0 auto; }
            .header { text-align: center; border-bottom: 2px dashed #0F5132; padding-bottom: 16px; margin-bottom: 16px; }
            .brand { color: #0F5132; font-size: 24px; font-weight: bold; margin: 0; }
            .mess-title { font-size: 16px; color: #374151; font-weight: 600; margin-top: 4px; }
            .slip-badge { display: inline-block; background: #DCFCE7; color: #15803D; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: bold; margin-top: 6px; }
            .member-box { background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; }
            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 13px; }
            .section-title { font-size: 14px; font-weight: bold; color: #0F5132; border-bottom: 1px solid #E5E7EB; padding-bottom: 4px; margin-top: 14px; margin-bottom: 8px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 10px; }
            td { padding: 6px 8px; border-bottom: 1px solid #F3F4F6; }
            td.amount { text-align: right; font-weight: 600; }
            .highlight-row { background: #F8FAF9; font-weight: bold; }
            .settlement-card { background: ${isSurplus ? '#ECFDF5' : '#FEF2F2'}; border: 2px solid ${isSurplus ? '#10B981' : '#EF4444'}; border-radius: 8px; padding: 16px; text-align: center; margin-top: 16px; }
            .settlement-title { font-size: 13px; color: #4B5563; font-weight: 600; }
            .settlement-amount { font-size: 26px; font-weight: 800; color: ${isSurplus ? '#059669' : '#DC2626'}; margin: 4px 0; }
            .settlement-note { font-size: 12px; color: ${isSurplus ? '#047857' : '#B91C1C'}; font-weight: 600; }
            .footer { text-align: center; margin-top: 20px; font-size: 11px; color: #9CA3AF; border-top: 1px solid #E5E7EB; padding-top: 12px; }
          </style>
        </head>
        <body>
          <div class="slip-container">
            <div class="header">
              <h1 class="brand">MessMate</h1>
              <div class="mess-title">${messName}</div>
              <div class="slip-badge">মাসিক মেস হিসাব রসিদ • ${monthYear}</div>
            </div>

            <div class="member-box">
              <div class="info-grid">
                <div><strong>সদস্য:</strong> ${memberName}</div>
                <div><strong>রুম ও সিট:</strong> ${roomBed}</div>
                <div><strong>পদবী:</strong> ${memberRole.toUpperCase()}</div>
                <div><strong>মোবাইল:</strong> ${phone}</div>
              </div>
            </div>

            <div class="section-title">১. খাবার খরচ খতিয়ান (Meal Expenditure)</div>
            <table>
              <tr>
                <td>মোট মিল সংখ্যা</td>
                <td class="amount">${mealUnits} Units</td>
              </tr>
              <tr>
                <td>প্রতি মিল কার্যকর রেট</td>
                <td class="amount">${formatTaka(mealRatePoisha)}</td>
              </tr>
              <tr class="highlight-row">
                <td>খাদ্য খরচ উপ-মোট</td>
                <td class="amount" style="color: #0F5132;">${formatTaka(foodCostPoisha)}</td>
              </tr>
            </table>

            <div class="section-title">২. মেস ভাড়া ও ইউটিলিটি শেয়ার (Rent & Utilities)</div>
            <table>
              <tr>
                <td>রুম সিট ভাড়া</td>
                <td class="amount">${formatTaka(rentPoisha)}</td>
              </tr>
              <tr>
                <td>ওয়াইফাই ইন্টারনেট শেয়ার</td>
                <td class="amount">${formatTaka(wifiPoisha)}</td>
              </tr>
              <tr>
                <td>বিদ্যুৎ বিল শেয়ার</td>
                <td class="amount">${formatTaka(electricityPoisha)}</td>
              </tr>
              <tr>
                <td>গ্যাস সিলিন্ডার বিল শেয়ার</td>
                <td class="amount">${formatTaka(gasPoisha)}</td>
              </tr>
              <tr>
                <td>খালা / বাবুর্চি বিল শেয়ার</td>
                <td class="amount">${formatTaka(buaPoisha)}</td>
              </tr>
              <tr>
                <td>ডাস্টবিন ও অন্যান্য মেস সার্ভিস</td>
                <td class="amount">${formatTaka(otherPoisha)}</td>
              </tr>
              <tr class="highlight-row">
                <td>ইউটিলিটি ও ভাড়া উপ-মোট</td>
                <td class="amount" style="color: #0F5132;">${formatTaka(totalUtilityPoisha)}</td>
              </tr>
            </table>

            <div class="section-title">৩. চূড়ান্ত হিসাব সমন্বয় (Financial Settlement)</div>
            <table>
              <tr>
                <td><strong>সর্বমোট মাসিক দাবি (খাবার + ভাড়া + ইউটিলিটি)</strong></td>
                <td class="amount" style="color: #DC2626;"><strong>${formatTaka(totalChargePoisha)}</strong></td>
              </tr>
              <tr>
                <td><strong>চলতি মাসে মেম্বারের মোট জমা (অগ্রিম পেইড)</strong></td>
                <td class="amount" style="color: #059669;"><strong>${formatTaka(totalPaidPoisha)}</strong></td>
              </tr>
            </table>

            <div class="settlement-card">
              <div class="settlement-title">চূড়ান্ত নিট ব্যালেন্স স্থিতি (Net Balance)</div>
              <div class="settlement-amount">${formatTaka(netBalancePoisha)}</div>
              <div class="settlement-note">
                ${isSurplus ? '✓ উদ্বৃত্ত জমা: মেস ফান্ড থেকে মেম্বারকে ফেরত দেওয়া হবে।' : '⚠ বকেয়া বিল: অনতিবিলম্বে মেস ফান্ডে পরিশোধযোগ্য।'}
              </div>
            </div>

            <div class="footer">
              Generated digitally by MessMate System on ${new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' })}<br/>
              স্বচ্ছ ও আধুনিক মেস ব্যবস্থাপনা • Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
            </div>
          </div>
        </body>
      </html>
    `;

    const { uri } = await Print.printToFileAsync({ html: htmlContent });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri);
    }
    return uri;
  }

  /**
   * Generates CSV format for Excel export.
   */
  generateCsvReport(expenses: Array<{ date: string; title: string; category: string; amountPoisha: number }>): string {
    const headers = 'Date,Expense Title,Category,Amount (BDT)\n';
    const rows = expenses
      .map((e) => `"${e.date}","${e.title}","${e.category}",${(e.amountPoisha / 100).toFixed(2)}`)
      .join('\n');
    return headers + rows;
  }

  /**
   * Generates and triggers native/web sharing for CSV ledger data.
   */
  async shareCsvReport(expenses: Array<{ date: string; title: string; category: string; amountPoisha: number }>, filename = 'messmate-expenses.csv'): Promise<void> {
    const csvContent = this.generateCsvReport(expenses);
    if (typeof window !== 'undefined' && window.document) {
      // Web Download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }
}

export const exportService = new ExportService();

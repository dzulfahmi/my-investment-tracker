// services/financialReportService.ts
import { db } from '@/lib/db';
import { FinancialReportAnalysisRecord, FinancialReportAnalysis } from '@/types';

export async function getFinancialAnalyses(): Promise<FinancialReportAnalysisRecord[]> {
  return db.financialAnalyses.orderBy('createdAt').reverse().toArray();
}

export async function addFinancialAnalysis(
  fileName: string,
  model: string,
  data: FinancialReportAnalysis
): Promise<number> {
  return db.financialAnalyses.add({
    createdAt: new Date(),
    fileName,
    model,
    data,
  });
}

export async function deleteFinancialAnalysis(id: number): Promise<void> {
  await db.financialAnalyses.delete(id);
}
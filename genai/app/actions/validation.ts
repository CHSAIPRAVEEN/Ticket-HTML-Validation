"use server";

import {
  ValidationRequest,
  EmailValidationRequest,
  FinalReport,
  ValidationStage,
} from "@/types";
import { runAIValidation, runAIEmailFormatValidation } from "@/ai/github-ai";
import { auth } from "@/lib/auth";
import { readFile } from "fs/promises";
import { join } from "path";

export async function validateTicket(request: ValidationRequest): Promise<{
  success: boolean;
  report?: FinalReport;
  error?: string;
}> {
  try {
    const session = await auth();
    if (!session?.user) {
      return { success: false, error: "Unauthorized" };
    }

    const stages: ValidationStage[] = [
      { name: "AI Validation", status: "pending" },
    ];

    stages[0].status = "running";
    const aiResult = await runAIValidation(request.pnrText, request.emailHtml);

    if (aiResult.status === "ERROR") {
      stages[0].status = "failed";
      stages[0].timestamp = new Date().toISOString();
      stages[0].message = aiResult.error;
      return { success: false, error: `AI Validation failed: ${aiResult.error}` };
    }

    stages[0].status = "completed";
    stages[0].timestamp = new Date().toISOString();

    const report: FinalReport = {
      overallStatus: aiResult.status as "PASS" | "WARNING" | "CRITICAL",
      confidenceScore: aiResult.confidenceScore,
      criticalIssues: aiResult.criticalIssues,
      warnings: aiResult.warnings,
      summary: aiResult.summary,
      leftLabel: "PNR",
      rightLabel: "Email",
      extractedData: aiResult.extractedData,
      comparisonTable: aiResult.comparisonTable,
      validationTimeline: stages,
      timestamp: new Date().toISOString(),
    };

    return { success: true, report };
  } catch (error) {
    console.error("Validation error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function validateEmailFormat(request: EmailValidationRequest): Promise<{
  success: boolean;
  report?: FinalReport;
  error?: string;
}> {
  try {
    const session = await auth();
    if (!session?.user) {
      return { success: false, error: "Unauthorized" };
    }

    const stages: ValidationStage[] = [
      { name: "AI Email Validation", status: "pending" },
    ];

    stages[0].status = "running";
    const aiResult = await runAIEmailFormatValidation(
      request.baseEmailHtml,
      request.compareEmailHtml,
    );

    if (aiResult.status === "ERROR") {
      stages[0].status = "failed";
      stages[0].timestamp = new Date().toISOString();
      stages[0].message = aiResult.error;
      return { success: false, error: `AI Email Validation failed: ${aiResult.error}` };
    }

    stages[0].status = "completed";
    stages[0].timestamp = new Date().toISOString();

    const report: FinalReport = {
      overallStatus: aiResult.status as "PASS" | "WARNING" | "CRITICAL",
      confidenceScore: aiResult.confidenceScore,
      criticalIssues: aiResult.criticalIssues,
      warnings: aiResult.warnings,
      summary: aiResult.summary,
      leftLabel: "Base Email",
      rightLabel: "Compared Email",
      extractedData: aiResult.extractedData,
      comparisonTable: aiResult.comparisonTable,
      validationTimeline: stages,
      timestamp: new Date().toISOString(),
    };

    return { success: true, report };
  } catch (error) {
    console.error("Email validation error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function loadSampleData(): Promise<{
  pnrText?: string;
  emailHtml?: string;
  error?: string;
}> {
  try {
    const root = process.cwd();
    const [pnrText, emailHtml] = await Promise.all([
      readFile(join(root, "samplepnr.txt"), "utf-8"),
      readFile(join(root, "sampleemail.txt"), "utf-8"),
    ]);
    return { pnrText, emailHtml };
  } catch {
    return { error: "Sample files not found" };
  }
}

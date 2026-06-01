export interface ExtractedData {
  pnr: Record<string, unknown>;
  email: Record<string, unknown>;
}

export interface ComparisonRow {
  field: string;
  pnr: string;
  email: string;
  match: boolean;
}

export interface AIValidationResult {
  status: "PASS" | "WARNING" | "CRITICAL" | "ERROR";
  criticalIssues: string[];
  warnings: string[];
  confidenceScore: number;
  summary: string;
  extractedData?: ExtractedData | null;
  comparisonTable?: ComparisonRow[];
  error?: string;
}

export interface FinalReport {
  overallStatus: "PASS" | "WARNING" | "CRITICAL";
  confidenceScore: number;
  criticalIssues: string[];
  warnings: string[];
  summary: string;
  leftLabel?: string;
  rightLabel?: string;
  extractedData?: ExtractedData | null;
  comparisonTable?: ComparisonRow[];
  validationTimeline: ValidationStage[];
  timestamp: string;
}

export interface ValidationStage {
  name: string;
  status: "pending" | "running" | "completed" | "failed";
  timestamp?: string;
  message?: string;
}

export interface ValidationRequest {
  pnrText: string;
  emailHtml: string;
}

export interface EmailValidationRequest {
  baseEmailHtml: string;
  compareEmailHtml: string;
}

"use client";

import { useState, useCallback } from "react";
import { toast } from "sonner";
import {
  validateTicket,
  validateEmailFormat,
  loadSampleData,
} from "@/app/actions/validation";
import { FinalReport } from "@/types";
import { ValidationReport } from "./validation-report";

export function ValidationWorkspace() {
  const [mode, setMode] = useState<"ticket" | "email">("ticket");
  const [pnrText, setPnrText] = useState("");
  const [emailHtml, setEmailHtml] = useState("");
  const [baseEmailHtml, setBaseEmailHtml] = useState("");
  const [compareEmailHtml, setCompareEmailHtml] = useState("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<FinalReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [leftHtmlPreview, setLeftHtmlPreview] = useState(false);
  const [rightHtmlPreview, setRightHtmlPreview] = useState(false);

  const handleFileUpload = useCallback((type: "pnr" | "html" | "baseHtml" | "compareHtml") => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = type === "pnr" ? ".txt,.pnr" : ".html,.htm";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        if (type === "pnr") setPnrText(text);
        else if (type === "html") setEmailHtml(text);
        else if (type === "baseHtml") setBaseEmailHtml(text);
        else setCompareEmailHtml(text);
        toast.success(`${file.name} loaded`);
      };
      reader.readAsText(file);
    };
    input.click();
  }, []);

  const handleValidate = async () => {
    if (mode === "ticket" && (!pnrText.trim() || !emailHtml.trim())) {
      toast.error("Provide both PNR data and email HTML");
      return;
    }

    if (mode === "email" && (!baseEmailHtml.trim() || !compareEmailHtml.trim())) {
      toast.error("Provide both base email HTML and compared email HTML");
      return;
    }

    setLoading(true);
    setReport(null);
    setErrorMsg(null);

    try {
      const res =
        mode === "ticket"
          ? await validateTicket({ pnrText, emailHtml })
          : await validateEmailFormat({ baseEmailHtml, compareEmailHtml });

      if (res.success && res.report) {
        setReport(res.report);
      } else {
        const msg = res.error || "Validation failed";
        setErrorMsg(msg);
        toast.error(msg);
      }
    } catch {
      const msg = "An error occurred during validation";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setPnrText("");
    setEmailHtml("");
    setBaseEmailHtml("");
    setCompareEmailHtml("");
    setReport(null);
    setErrorMsg(null);
    setLeftHtmlPreview(false);
    setRightHtmlPreview(false);
  };

  return (
    <div className="space-y-5">
      {/* Mode Switch */}
      <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
        <button
          onClick={() => {
            setMode("ticket");
            setReport(null);
            setErrorMsg(null);
          }}
          className={`px-3 py-1.5 text-sm border cursor-pointer ${
            mode === "ticket"
              ? "border-neutral-900 bg-neutral-900 text-white"
              : "border-neutral-300 text-neutral-700 hover:bg-neutral-50"
          }`}
        >
          Ticket Validation
        </button>
        <button
          onClick={() => {
            setMode("email");
            setReport(null);
            setErrorMsg(null);
          }}
          className={`px-3 py-1.5 text-sm border cursor-pointer ${
            mode === "email"
              ? "border-neutral-900 bg-neutral-900 text-white"
              : "border-neutral-300 text-neutral-700 hover:bg-neutral-50"
          }`}
        >
          Email Layout Validation
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={handleValidate}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium bg-neutral-900 text-white hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {loading
            ? mode === "ticket"
              ? "Validating..."
              : "Validating emails..."
            : "Run Validation"}
        </button>
        {mode === "ticket" && (
          <button
            onClick={async () => {
              const data = await loadSampleData();
              if (data.pnrText && data.emailHtml) {
                setPnrText(data.pnrText);
                setEmailHtml(data.emailHtml);
                toast.success("Sample loaded");
              } else {
                toast.error(data.error || "Failed to load sample");
              }
            }}
            className="px-4 py-2 text-sm border border-neutral-300 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
          >
            Load Sample
          </button>
        )}
        <button
          onClick={handleClear}
          className="px-4 py-2 text-sm border border-neutral-300 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
        >
          Clear
        </button>
      </div>

      {/* Input panels */}
      {mode === "ticket" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-neutral-900">PNR / GDS Data</label>
              <button
                onClick={() => handleFileUpload("pnr")}
                className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
              >
                upload file
              </button>
            </div>
            <textarea
              value={pnrText}
              onChange={(e) => setPnrText(e.target.value)}
              placeholder="Paste raw PNR/GDS data here..."
              className="w-full h-[480px] font-mono text-sm p-3 border border-neutral-200 bg-white resize-none focus:outline-none focus:border-neutral-400 placeholder:text-neutral-400"
              spellCheck={false}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-neutral-900">Email HTML</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setRightHtmlPreview(!rightHtmlPreview)}
                  className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
                >
                  {rightHtmlPreview ? "show source" : "preview"}
                </button>
                <button
                  onClick={() => handleFileUpload("html")}
                  className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
                >
                  upload file
                </button>
              </div>
            </div>
            {rightHtmlPreview ? (
              <div
                className="w-full h-[480px] overflow-auto border border-neutral-200 bg-white p-3 text-sm"
                dangerouslySetInnerHTML={{ __html: emailHtml }}
              />
            ) : (
              <textarea
                value={emailHtml}
                onChange={(e) => setEmailHtml(e.target.value)}
                placeholder="Paste email HTML here..."
                className="w-full h-[480px] font-mono text-sm p-3 border border-neutral-200 bg-white resize-none focus:outline-none focus:border-neutral-400 placeholder:text-neutral-400"
                spellCheck={false}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-neutral-900">Base Email HTML</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setLeftHtmlPreview(!leftHtmlPreview)}
                  className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
                >
                  {leftHtmlPreview ? "show source" : "preview"}
                </button>
                <button
                  onClick={() => handleFileUpload("baseHtml")}
                  className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
                >
                  upload file
                </button>
              </div>
            </div>
            {leftHtmlPreview ? (
              <div
                className="w-full h-[480px] overflow-auto border border-neutral-200 bg-white p-3 text-sm"
                dangerouslySetInnerHTML={{ __html: baseEmailHtml }}
              />
            ) : (
              <textarea
                value={baseEmailHtml}
                onChange={(e) => setBaseEmailHtml(e.target.value)}
                placeholder="Paste the base/reference email HTML here..."
                className="w-full h-[480px] font-mono text-sm p-3 border border-neutral-200 bg-white resize-none focus:outline-none focus:border-neutral-400 placeholder:text-neutral-400"
                spellCheck={false}
              />
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-neutral-900">Compared Email HTML</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setRightHtmlPreview(!rightHtmlPreview)}
                  className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
                >
                  {rightHtmlPreview ? "show source" : "preview"}
                </button>
                <button
                  onClick={() => handleFileUpload("compareHtml")}
                  className="text-xs text-neutral-500 hover:text-neutral-900 underline cursor-pointer"
                >
                  upload file
                </button>
              </div>
            </div>
            {rightHtmlPreview ? (
              <div
                className="w-full h-[480px] overflow-auto border border-neutral-200 bg-white p-3 text-sm"
                dangerouslySetInnerHTML={{ __html: compareEmailHtml }}
              />
            ) : (
              <textarea
                value={compareEmailHtml}
                onChange={(e) => setCompareEmailHtml(e.target.value)}
                placeholder="Paste the email HTML to compare against the base email..."
                className="w-full h-[480px] font-mono text-sm p-3 border border-neutral-200 bg-white resize-none focus:outline-none focus:border-neutral-400 placeholder:text-neutral-400"
                spellCheck={false}
              />
            )}
          </div>
        </div>
      )}

      {/* Status */}
      {loading && (
        <p className="text-sm text-neutral-500">
          {mode === "ticket" ? "Running AI validation..." : "Running AI email format validation..."}
        </p>
      )}

      {errorMsg && !report && (
        <p className="text-sm text-red-600">Error: {errorMsg}</p>
      )}

      {/* Results */}
      {report && <ValidationReport report={report} />}
    </div>
  );
}

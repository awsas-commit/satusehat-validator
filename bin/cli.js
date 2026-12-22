#!/usr/bin/env node
import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { explainOperationOutcome, validateResource } from "../src/index.js";

const args = process.argv.slice(2);
const jsonOutput = args.includes("--json");
const explainMode = args.includes("--explain");
const files = args.filter((arg) => !arg.startsWith("--"));

if (files.length === 0 || args.includes("--help")) {
  console.log(`satusehat-validator: periksa payload FHIR SATUSEHAT sebelum dikirim.

Pakai:
  satusehat-validator <file.json> [file-lain.json]
  satusehat-validator [--json] <folder>
  satusehat-validator --json <file.json>
  satusehat-validator --explain <operation-outcome.json>

Keluar dengan kode 1 bila ada error, 0 bila bersih atau hanya peringatan.`);
  process.exit(files.length === 0 && !args.includes("--help") ? 1 : 0);
}

async function checkFile(file) {
  let payload;
  try {
    payload = JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    return { file, error: `Tidak bisa membaca JSON: ${error.message}` };
  }

  if (explainMode || payload?.resourceType === "OperationOutcome") {
    return { file, explanation: explainOperationOutcome(payload) };
  }
  return { file, issues: validateResource(payload) };
}

let folderMode = false;
const report = [];
for (const input of files) {
  let paths = [input];
  try {
    if ((await stat(input)).isDirectory()) {
      folderMode = true;
      const entries = await readdir(input, { withFileTypes: true });
      paths = entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .map((entry) => join(input, entry.name))
        .sort();
      if (!paths.length) report.push({ file: input, error: "Tidak ada file .json di folder ini." });
    }
  } catch (error) {
    report.push({ file: input, error: `Tidak bisa membaca input: ${error.message}` });
    continue;
  }
  for (const file of paths) report.push(await checkFile(file));
}

const failed = report.filter((entry) =>
  entry.error || entry.issues?.some((issue) => issue.severity === "error")
).length;

if (jsonOutput) {
  console.log(JSON.stringify(report, null, 2));
} else if (folderMode) {
  for (const entry of report) {
    if (entry.error) {
      console.log(`${entry.file}: ERROR ${entry.error}`);
    } else if (entry.explanation) {
      console.log(`${entry.file}: ${entry.explanation.summary}`);
    } else {
      const errors = entry.issues.filter((issue) => issue.severity === "error").length;
      const warnings = entry.issues.filter((issue) => issue.severity === "warning").length;
      console.log(`${entry.file}: ${errors} error, ${warnings} peringatan`);
    }
  }
  console.log(`Total: ${report.length} hasil, ${failed} dengan error.`);
} else {
  for (const entry of report) {
    console.log(entry.file);
    if (entry.error) {
      console.log(`  ERROR ${entry.error}`);
    } else if (entry.explanation) {
      console.log(`  ${entry.explanation.summary}`);
      for (const item of entry.explanation.items) {
        const rule = item.ruleNumber ? ` (RuleNumber ${item.ruleNumber})` : "";
        console.log(`  [${item.severity}] ${item.title}${rule}`);
        console.log(`    ${item.diagnostics}`);
        console.log(`    Perbaikan: ${item.hint}`);
      }
      console.log(`  Rujukan resmi: ${entry.explanation.reference}`);
    } else if (entry.issues.length === 0) {
      console.log("  Bersih. Tidak ada masalah yang ditemukan checker ini.");
    } else {
      for (const item of entry.issues) {
        console.log(`  [${item.severity}] ${item.path}: ${item.message}`);
        console.log(`    Perbaikan: ${item.hint}`);
      }
    }
  }
}

process.exitCode = failed ? 1 : 0;

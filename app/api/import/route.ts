// app/api/import/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type IncomingBody = {
  filename?: string;
  content?: string;
  importApiKey?: string;
  apiKey?: string;
};

type MappingRow = { pattern: string; normalized: string; category: string };
type CompiledMap = { patRaw: string; patNorm: string; normalized: string; category: string };

function norm(s: string) {
  return (s || "").toLowerCase().trim().replace(/\s+/g, " ");
}

function toAlnumUpper(s: string) {
  return (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function detectDelimiter(line: string) {
  if (line.includes("\t")) return "\t";
  if (line.includes(",")) return ",";
  return "\t";
}

function parseDelimitedLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (ch === '"') {
      const next = line[i + 1];
      if (inQuotes && next === '"') {
        cur += '"';
        i++;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }

    if (!inQuotes && ch === delim) {
      out.push(cur.trim());
      cur = "";
      continue;
    }

    cur += ch;
  }

  out.push(cur.trim());
  return out;
}

function findHeader(lines: string[]) {
  const required = ["transaction type", "date posted", "transaction amount", "description"];

  for (let i = 0; i < lines.length; i++) {
    const raw = (lines[i] || "").trim();
    if (!raw) continue;

    const delim = detectDelimiter(raw);
    const cols = parseDelimitedLine(raw, delim).map(norm);

    if (required.every((r) => cols.includes(r))) return { headerIndex: i, delim, cols };
  }
  return null;
}

function pickIndex(cols: string[], name: string) {
  return cols.findIndex((c) => c === norm(name));
}

function parseBmoDateToISO(dateRaw: string): string | null {
  const s = (dateRaw || "").trim();
  if (!s) return null;

  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const [mm, dd, yyyy] = s.split("/");
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }

  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString().slice(0, 10);
}

function parseAmount(amountRaw: string): number | null {
  const s = (amountRaw || "").toString().trim();
  if (!s) return null;

  const cleaned = s.replace(/[$,]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function cleanPayee(description: string): string {
  const s = (description || "").trim();
  if (!s) return "Unknown";
  return s.replace(/\s+/g, " ").replace(/^\[.*?\]\s*/g, "").trim().slice(0, 180);
}

function normPayee(payee: string): string {
  return (payee || "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

function compileMappings(rows: MappingRow[]): CompiledMap[] {
  // Precompute normalized pattern once, and sort by pattern length desc (more specific first)
  const compiled = (rows || [])
    .map((r) => {
      const patRaw = (r.pattern || "").trim();
      const patNorm = toAlnumUpper(patRaw);
      return {
        patRaw,
        patNorm,
        normalized: (r.normalized || "").trim(),
        category: (r.category || "").trim(),
      };
    })
    .filter((m) => m.patNorm.length > 0);

  compiled.sort((a, b) => b.patNorm.length - a.patNorm.length);
  return compiled;
}

function applyMapping(description: string, compiled: CompiledMap[]) {
  const hay = toAlnumUpper(description);

  for (const m of compiled) {
    if (hay.includes(m.patNorm)) {
      return {
        category: m.category || "Uncategorized",
        normalized: m.normalized || "",
        matched_pattern: m.patRaw,
      };
    }
  }

  return { category: "Uncategorized", normalized: "", matched_pattern: "" };
}

export async function POST(req: Request) {
  try {
    const IMPORT_API_KEY = process.env.IMPORT_API_KEY || "";
    const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

    if (!SUPABASE_URL || !SERVICE_ROLE) {
      return NextResponse.json({ ok: false, error: "Missing Supabase server env vars" }, { status: 500 });
    }

    const authHeader = req.headers.get("authorization") || "";
    const apiKeyHeader = req.headers.get("x-api-key") || req.headers.get("x-import-api-key") || "";

    const body = (await req.json().catch(() => ({}))) as IncomingBody;
    const bodyKey = (body.importApiKey || body.apiKey || "").trim();

    // Resolve auth: Bearer token (user) takes priority over API key (admin/CLI)
    let ownerId: string | null = null;

    if (authHeader.startsWith("Bearer ")) {
      const bearerToken = authHeader.slice(7);
      // Verify token via Supabase and extract user ID
      const serviceClient = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
      const { data: { user }, error: authErr } = await serviceClient.auth.getUser(bearerToken);
      if (authErr || !user) {
        return NextResponse.json({ ok: false, error: "Invalid or expired auth token" }, { status: 401 });
      }
      ownerId = user.id;
    } else {
      // Fall back to API key (CLI/automation use)
      const providedKey = (apiKeyHeader || bodyKey).trim();
      if (!IMPORT_API_KEY || providedKey !== IMPORT_API_KEY) {
        return NextResponse.json({ ok: false, error: "Unauthorized: provide a Bearer token or valid x-api-key" }, { status: 401 });
      }
    }

    const content = (body.content || "").toString();
    if (!content.trim()) {
      return NextResponse.json({ ok: false, error: "Missing file content" }, { status: 400 });
    }

    const lines = content.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");

    const header = findHeader(lines);
    if (!header) {
      return NextResponse.json(
        { ok: false, error: "Could not find header row. Expected: Transaction Type, Date Posted, Transaction Amount, Description" },
        { status: 400 }
      );
    }

    const { headerIndex, delim, cols } = header;

    const idxType = pickIndex(cols, "Transaction Type");
    const idxDate = pickIndex(cols, "Date Posted");
    const idxAmt = pickIndex(cols, "Transaction Amount");
    const idxDesc = pickIndex(cols, "Description");

    if (idxType < 0 || idxDate < 0 || idxAmt < 0 || idxDesc < 0) {
      return NextResponse.json({ ok: false, error: "Header detected but required columns missing" }, { status: 400 });
    }

    const rowsToInsert: Array<{
      date_raw: string;
      transaction_type: string;
      amount_raw: string;
      description: string;
      processed: boolean;
    }> = [];

    for (let i = headerIndex + 1; i < lines.length; i++) {
      const raw = (lines[i] || "").trim();
      if (!raw) continue;

      const fields = parseDelimitedLine(raw, delim);

      const tType = (fields[idxType] || "").trim();
      const dPosted = (fields[idxDate] || "").trim();
      const amt = (fields[idxAmt] || "").trim();

      let desc = (fields[idxDesc] || "").trim();
      if (fields.length > idxDesc + 1) {
        const tail = fields.slice(idxDesc + 1).join(" ").trim();
        if (tail) desc = `${desc} ${tail}`.trim();
      }

      if (!tType || !dPosted || !amt) continue;

      rowsToInsert.push({
        date_raw: dPosted,
        transaction_type: tType.toUpperCase(),
        amount_raw: amt,
        description: desc || "Unknown",
        processed: false,
      });
    }

    if (rowsToInsert.length === 0) {
      return NextResponse.json({ ok: false, error: "No data rows found after header", headerIndex }, { status: 400 });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
    // ownerId may be null for API-key imports (admin mode, no RLS owner)

    // Load mappings once
    const { data: mappingRows, error: mapErr } = await supabase
      .from("payee_mapping")
      .select("pattern,normalized,category")
      .limit(5000);

    if (mapErr) return NextResponse.json({ ok: false, error: mapErr.message }, { status: 500 });

    const compiled = compileMappings((mappingRows || []) as MappingRow[]);

    // Insert staging rows and capture IDs
    const BATCH = 500;
    let insertedCount = 0;
    const insertedStage: any[] = [];

    for (let i = 0; i < rowsToInsert.length; i += BATCH) {
      const batch = rowsToInsert.slice(i, i + BATCH);

      const { data, error } = await supabase
        .from("staging_import")
        .insert(batch)
        .select("id,date_raw,transaction_type,amount_raw,description,processed");

      if (error) {
        return NextResponse.json({ ok: false, error: error.message, inserted_count: insertedCount }, { status: 500 });
      }

      insertedCount += batch.length;
      if (data && data.length) insertedStage.push(...data);
    }

    const stageIds = insertedStage.map((r: any) => r.id).filter(Boolean);

    // Reset-friendly: delete existing tx for these stage IDs
    let deletedExistingTxCount = 0;
    for (let i = 0; i < stageIds.length; i += BATCH) {
      const batchIds = stageIds.slice(i, i + BATCH);

      const { data, error } = await supabase
        .from("transactions")
        .delete()
        .in("source_staging_id", batchIds)
        .select("id");

      if (error) {
        return NextResponse.json(
          { ok: false, error: error.message, inserted_count: insertedCount, deleted_existing_tx_count: deletedExistingTxCount },
          { status: 500 }
        );
      }

      deletedExistingTxCount += (data || []).length;
    }

    // Transform + apply mapping
    const candidates = insertedStage
      .map((r: any) => {
        const iso = parseBmoDateToISO(r.date_raw);
        const amtNum = parseAmount(r.amount_raw);
        if (!iso || amtNum === null) return null;

        const rawDesc = String(r.description || "");
        const basePayeeClean = cleanPayee(rawDesc);

        const mapped = applyMapping(rawDesc, compiled);
        const finalPayeeClean = mapped.normalized ? mapped.normalized : basePayeeClean;

        return {
          date: iso,
          transaction_type: String(r.transaction_type || ""),
          amount: amtNum,
          description: rawDesc,
          payee_clean: finalPayeeClean,
          payee_norm: normPayee(finalPayeeClean),
          category: mapped.category || "Uncategorized",
          is_transfer: false,
          is_savings: false,
          likely_loc: false,
          notes: mapped.matched_pattern ? `mapped:${mapped.matched_pattern}` : null,
          source_staging_id: r.id,
          date_parsed: iso,
          amount_num: amtNum,
          processed: true,
          ...(ownerId ? { owner: ownerId } : {}),
        };
      })
      .filter(Boolean) as any[];

    if (candidates.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Inserted staging rows but none could be parsed into transactions.", inserted_count: insertedCount },
        { status: 400 }
      );
    }

    // Insert fresh
    let processedCount = 0;
    const sample: any[] = [];

    for (let i = 0; i < candidates.length; i += BATCH) {
      const batch = candidates.slice(i, i + BATCH);

      const { data, error } = await supabase
        .from("transactions")
        .insert(batch)
        .select("id,source_staging_id,category,payee_clean,notes")
        .limit(20);

      if (error) {
        return NextResponse.json(
          { ok: false, error: error.message, inserted_count: insertedCount, processed_count: processedCount },
          { status: 500 }
        );
      }

      processedCount += batch.length;
      if (data && data.length && sample.length < 20) sample.push(...data.slice(0, 20 - sample.length));
    }

    // Mark staging processed
    const { error: updErr } = await supabase.from("staging_import").update({ processed: true }).in("id", stageIds);
    if (updErr) {
      return NextResponse.json(
        { ok: false, error: updErr.message, inserted_count: insertedCount, processed_count: processedCount },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      filename: body.filename || null,
      detected: { delimiter: delim === "\t" ? "TAB" : "COMMA", headerIndex, headerColumns: cols },
      mapping_count: compiled.length,
      inserted_count: insertedCount,
      deleted_existing_tx_count: deletedExistingTxCount,
      processed_count: processedCount,
      sample_transactions: sample,
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 500 });
  }
}

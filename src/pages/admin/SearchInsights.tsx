import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Download, Loader2, RefreshCw, Search, SearchX, TrendingDown, TrendingUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

type SearchLog = {
  category_group: string | null;
  created_at: string;
  device: string | null;
  id: string;
  normalized_query: string;
  query: string;
  results_count: number;
  session_id: string | null;
  source: string;
};

type TermRow = {
  avgResults: number;
  devices: Record<string, number>;
  example: string;
  lastSearched: string;
  previous: number;
  searches: number;
  sessions: number;
  term: string;
  zeroResults: number;
};

const db = supabase as unknown as SupabaseClient;
const PERIODS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];
const DAY_MS = 24 * 60 * 60 * 1000;

function pctChange(current: number, previous: number) {
  if (!previous) return current ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-KE", {
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
  });
}

async function fetchLogs(sinceIso: string) {
  const pageSize = 1000;
  const rows: SearchLog[] = [];
  for (let from = 0; from < 20000; from += pageSize) {
    const { data, error } = await db
      .from("search_logs")
      .select("id, query, normalized_query, results_count, source, device, session_id, category_group, created_at")
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...((data || []) as SearchLog[]));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

export default function SearchInsights() {
  const [days, setDays] = useState(30);
  const [logs, setLogs] = useState<SearchLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [includeTypeahead, setIncludeTypeahead] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Load the current period plus the one before it, for comparison.
      const since = new Date(Date.now() - days * 2 * DAY_MS).toISOString();
      setLogs(await fetchLogs(since));
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : String(loadError);
      setError(message);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load();
  }, [load]);

  const report = useMemo(() => {
    const now = Date.now();
    const periodStart = now - days * DAY_MS;
    const usable = logs.filter((log) => includeTypeahead || log.source !== "typeahead");
    const current = usable.filter((log) => new Date(log.created_at).getTime() >= periodStart);
    const previous = usable.filter((log) => new Date(log.created_at).getTime() < periodStart);

    const terms = new Map<string, TermRow & { sessionSet: Set<string>; resultSum: number }>();
    current.forEach((log) => {
      const key = log.normalized_query;
      const row =
        terms.get(key) ||
        {
          avgResults: 0,
          devices: {},
          example: log.query,
          lastSearched: log.created_at,
          previous: 0,
          resultSum: 0,
          searches: 0,
          sessionSet: new Set<string>(),
          sessions: 0,
          term: key,
          zeroResults: 0,
        };
      row.searches += 1;
      row.resultSum += log.results_count;
      if (log.results_count === 0) row.zeroResults += 1;
      if (log.session_id) row.sessionSet.add(log.session_id);
      if (log.device) row.devices[log.device] = (row.devices[log.device] || 0) + 1;
      if (log.created_at > row.lastSearched) row.lastSearched = log.created_at;
      terms.set(key, row);
    });
    previous.forEach((log) => {
      const row = terms.get(log.normalized_query);
      if (row) row.previous += 1;
    });

    const rows: TermRow[] = Array.from(terms.values()).map((row) => ({
      ...row,
      avgResults: row.searches ? Math.round((row.resultSum / row.searches) * 10) / 10 : 0,
      sessions: row.sessionSet.size || row.searches,
    }));

    const topSearches = [...rows].sort((a, b) => b.searches - a.searches);
    const demandGaps = rows
      .filter((row) => row.zeroResults > 0 && row.zeroResults >= row.searches / 2)
      .sort((a, b) => b.zeroResults - a.zeroResults);
    const rising = rows
      .filter((row) => row.searches >= 2)
      .map((row) => ({ ...row, change: pctChange(row.searches, row.previous) }))
      .sort((a, b) => b.change - a.change || b.searches - a.searches)
      .slice(0, 8);

    const zeroCurrent = current.filter((log) => log.results_count === 0).length;
    const zeroPrevious = previous.filter((log) => log.results_count === 0).length;
    const sessionsCurrent = new Set(current.map((log) => log.session_id).filter(Boolean)).size;
    const sessionsPrevious = new Set(previous.map((log) => log.session_id).filter(Boolean)).size;
    const mobileShare = current.length
      ? Math.round((current.filter((log) => log.device === "mobile").length / current.length) * 100)
      : 0;

    // Daily trend for the chart.
    const buckets = new Map<string, { day: string; searches: number; noResults: number }>();
    for (let index = days - 1; index >= 0; index--) {
      const date = new Date(now - index * DAY_MS);
      const key = date.toISOString().slice(0, 10);
      buckets.set(key, {
        day: date.toLocaleDateString("en-KE", { day: "numeric", month: "short" }),
        noResults: 0,
        searches: 0,
      });
    }
    current.forEach((log) => {
      const bucket = buckets.get(log.created_at.slice(0, 10));
      if (!bucket) return;
      bucket.searches += 1;
      if (log.results_count === 0) bucket.noResults += 1;
    });

    return {
      demandGaps,
      kpis: {
        mobileShare,
        searches: { current: current.length, previous: previous.length },
        sessions: { current: sessionsCurrent, previous: sessionsPrevious },
        uniqueTerms: rows.length,
        zeroRate: {
          current: current.length ? Math.round((zeroCurrent / current.length) * 100) : 0,
          previous: previous.length ? Math.round((zeroPrevious / previous.length) * 100) : 0,
        },
      },
      rising,
      topSearches,
      trend: Array.from(buckets.values()),
    };
  }, [days, includeTypeahead, logs]);

  const filterRows = <T extends TermRow>(rows: T[]) => {
    const q = filter.trim().toLowerCase();
    return q ? rows.filter((row) => row.term.includes(q) || row.example.toLowerCase().includes(q)) : rows;
  };

  const exportCsv = () => {
    const header = ["term", "example_query", "searches", "previous_period", "zero_result_searches", "avg_results", "unique_shoppers", "last_searched"];
    const lines = report.topSearches.map((row) =>
      [row.term, row.example, row.searches, row.previous, row.zeroResults, row.avgResults, row.sessions, row.lastSearched]
        .map((value) => `"${String(value).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `techify-search-report-${days}d-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const kpiCards = [
    {
      label: "Searches",
      value: report.kpis.searches.current.toLocaleString(),
      change: pctChange(report.kpis.searches.current, report.kpis.searches.previous),
      sub: `vs ${report.kpis.searches.previous.toLocaleString()} previous ${days} days`,
      goodWhenUp: true,
    },
    {
      label: "Shoppers searching",
      value: report.kpis.sessions.current.toLocaleString(),
      change: pctChange(report.kpis.sessions.current, report.kpis.sessions.previous),
      sub: `vs ${report.kpis.sessions.previous.toLocaleString()} previous period`,
      goodWhenUp: true,
    },
    {
      label: "No-result rate",
      value: `${report.kpis.zeroRate.current}%`,
      change: report.kpis.zeroRate.current - report.kpis.zeroRate.previous,
      sub: `was ${report.kpis.zeroRate.previous}% (points change)`,
      goodWhenUp: false,
    },
    {
      label: "Unique search terms",
      value: report.kpis.uniqueTerms.toLocaleString(),
      sub: `${report.kpis.mobileShare}% of searches on mobile`,
    },
  ];

  const tableFor = (rows: TermRow[], emptyText: string, highlightZero = false) => (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Search term</TableHead>
            <TableHead className="text-right">Searches</TableHead>
            <TableHead className="text-right">Prev.</TableHead>
            <TableHead className="text-right">No results</TableHead>
            <TableHead className="text-right">Avg results</TableHead>
            <TableHead className="text-right">Shoppers</TableHead>
            <TableHead>Last searched</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                {emptyText}
              </TableCell>
            </TableRow>
          ) : (
            rows.slice(0, 100).map((row) => (
              <TableRow key={row.term}>
                <TableCell className="font-medium">
                  {row.example}
                  {highlightZero && row.zeroResults === row.searches ? (
                    <Badge variant="destructive" className="ml-2 text-[10px]">Not stocked</Badge>
                  ) : null}
                </TableCell>
                <TableCell className="text-right font-semibold">{row.searches}</TableCell>
                <TableCell className="text-right text-muted-foreground">{row.previous}</TableCell>
                <TableCell className={`text-right ${row.zeroResults ? "text-red-600 font-medium" : ""}`}>
                  {row.zeroResults}
                </TableCell>
                <TableCell className="text-right">{row.avgResults}</TableCell>
                <TableCell className="text-right">{row.sessions}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(row.lastSearched)}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Search Insights</h1>
            <p className="text-muted-foreground">
              What shoppers search for on the store, including products you don&apos;t stock yet.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={String(days)} onValueChange={(value) => setDays(Number(value))}>
              <TabsList>
                {PERIODS.map((period) => (
                  <TabsTrigger key={period.days} value={String(period.days)}>
                    {period.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <Button variant="outline" size="icon" onClick={() => void load()} aria-label="Refresh">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={exportCsv} disabled={!report.topSearches.length}>
              <Download className="mr-2 h-4 w-4" /> CSV
            </Button>
          </div>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Search report is not set up yet</AlertTitle>
            <AlertDescription>
              Run the SQL in <code>supabase/migrations/20261011120000_search_logs.sql</code> in the Supabase SQL
              editor, then refresh. ({error})
            </AlertDescription>
          </Alert>
        ) : null}

        {loading ? (
          <div className="flex items-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading search data...
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {kpiCards.map((card) => {
                const up = (card.change ?? 0) >= 0;
                const good = card.goodWhenUp === undefined ? null : up === card.goodWhenUp;
                return (
                  <Card key={card.label}>
                    <CardHeader className="pb-2">
                      <CardDescription>{card.label}</CardDescription>
                      <CardTitle className="text-3xl">{card.value}</CardTitle>
                    </CardHeader>
                    <CardContent className="flex items-center gap-2 text-xs text-muted-foreground">
                      {card.change !== undefined ? (
                        <span
                          className={`inline-flex items-center font-semibold ${
                            good === null ? "" : good ? "text-green-600" : "text-red-600"
                          }`}
                        >
                          {up ? <TrendingUp className="mr-1 h-3 w-3" /> : <TrendingDown className="mr-1 h-3 w-3" />}
                          {up ? "+" : ""}
                          {card.change}
                          {card.label === "No-result rate" ? " pts" : "%"}
                        </span>
                      ) : null}
                      <span>{card.sub}</span>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Daily searches</CardTitle>
                <CardDescription>All searches vs searches that found nothing</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.trend} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="searches" name="Searches" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="noResults" name="No results" fill="#f59e0b" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <SearchX className="h-5 w-5 text-red-600" /> Demand you&apos;re missing
                  </CardTitle>
                  <CardDescription>
                    Searches that found nothing. These are products to source or list.
                  </CardDescription>
                </CardHeader>
                <CardContent>{tableFor(filterRows(report.demandGaps), "No missed searches in this period.", true)}</CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <TrendingUp className="h-5 w-5 text-green-600" /> Rising searches
                  </CardTitle>
                  <CardDescription>Biggest growth vs the previous {days} days</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {report.rising.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Not enough data yet.</p>
                  ) : (
                    report.rising.map((row) => (
                      <div key={row.term} className="flex items-center justify-between gap-2 text-sm">
                        <span className="truncate">{row.example}</span>
                        <span className="shrink-0 font-semibold">
                          {row.searches}{" "}
                          <span className="text-xs text-green-600">+{row.change}%</span>
                        </span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="gap-3 md:flex-row md:items-center md:justify-between md:space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Search className="h-5 w-5" /> All search terms
                  </CardTitle>
                  <CardDescription>Ranked by number of searches</CardDescription>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={includeTypeahead}
                      onChange={(event) => setIncludeTypeahead(event.target.checked)}
                    />
                    Include typed-but-not-submitted
                  </label>
                  <Input
                    placeholder="Filter terms..."
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    className="sm:w-56"
                  />
                </div>
              </CardHeader>
              <CardContent>{tableFor(filterRows(report.topSearches), "No searches recorded in this period yet.")}</CardContent>
            </Card>
          </>
        )}
      </div>
    </AdminLayout>
  );
}

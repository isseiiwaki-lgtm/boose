"use client";

import { useState } from "react";
import { Loader2, Search, CheckCircle2, AlertCircle, Copy } from "lucide-react";

export default function Home() {
  const [companyName, setCompanyName] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName || !url) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName, url }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "分析に失敗しました");
      setResult(data);
    } catch (err: any) {
      setError(err?.message ?? "エラーが発生しました");
    } finally {
      setLoading(false);
    }
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {}
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6 md:p-12 font-sans text-slate-900">
      <div className="max-w-5xl mx-auto space-y-10">
        <header className="text-center space-y-3">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight">
            boose
            <span className="text-blue-600 block text-lg font-medium mt-2">
              AI Exhibition Booth Planner
            </span>
          </h1>
          <p className="text-slate-600">
            会社名とURLを入力すると、HPのメッセージから「2小間(3m×6m)・高さ2700以下・バックパネル＋カウンターのみ・照明3灯・正面カメラ」の Nano Banana Pro 用プロンプトを自動生成します。
          </p>
        </header>

        <div className="bg-white rounded-2xl shadow-xl p-8 border border-slate-100">
          <form onSubmit={handleAnalyze} className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">会社名</label>
                <input
                  type="text"
                  placeholder="例: 株式会社サンプル"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-700">Webサイト URL</label>
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className={[
                "w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold text-white transition-all shadow-lg",
                loading ? "bg-slate-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 active:scale-[0.99]",
              ].join(" ")}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  AIが分析中...
                </>
              ) : (
                <>
                  <Search className="w-5 h-5" />
                  分析して提案を生成
                </>
              )}
            </button>
          </form>

          {error && (
            <div className="mt-6 p-4 bg-red-50 text-red-700 rounded-xl flex items-start gap-3 border border-red-100">
              <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">エラー</p>
                <p className="text-sm mt-1">{error}</p>
                {error.includes("GEMINI_API_KEY") && (
                  <p className="text-xs mt-2 text-red-800 font-mono bg-red-100/50 p-2 rounded">
                    .env.local に GEMINI_API_KEY=xxxxx を設定して、npm run dev を再起動してください。
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {result && (
          <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-100">
            <div className="bg-slate-900 p-6 text-white flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <CheckCircle2 className="text-green-400" />
                  生成結果
                </h2>
                <p className="text-slate-400 text-sm mt-1">{result.company_name}</p>
              </div>
              <a
                href={result.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-300 hover:text-blue-200 underline"
              >
                サイトを確認 →
              </a>
            </div>

            <div className="p-8 space-y-10">
              {/* 固定仕様（確認用） */}
              <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <h3 className="font-bold text-slate-800">固定仕様（このアプリはここを必ず守る）</h3>
                <ul className="mt-3 text-sm text-slate-700 list-disc list-inside space-y-1">
                  <li>2小間（3m×6m）</li>
                  <li>高さ2700mm以下（上部装飾なし）</li>
                  <li>什器は「全面バックパネル＋展示会カウンター」だけ</li>
                  <li>照明は上からスポットライト3か所</li>
                  <li>カメラは正面（フロントビュー）</li>
                  <li>日本語中心、HPのメッセージを反映</li>
                </ul>
              </section>

              {/* Nano Banana Pro */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-lg font-bold text-slate-800">Nano Banana Pro 用プロンプト</h3>
                  <button
                    type="button"
                    onClick={() => copyText(result?.nano_banana_prompts?.single_best || "")}
                    className="text-xs px-3 py-2 rounded-lg border bg-white hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" />
                    Single Best をコピー
                  </button>
                </div>

                {/* Single Best */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-slate-800">Single Best</p>
                  </div>
                  <pre className="mt-3 text-sm whitespace-pre-wrap break-words text-slate-800">
                    {result?.nano_banana_prompts?.single_best}
                  </pre>
                </div>

                {/* Variants */}
                <div className="grid md:grid-cols-3 gap-4">
                  {["A", "B", "C"].map((k) => (
                    <div key={k} className="rounded-xl border border-slate-200 bg-white p-5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-800">Variant {k}</p>
                        <button
                          type="button"
                          onClick={() => copyText(result?.nano_banana_prompts?.variants?.[k] || "")}
                          className="text-xs px-2 py-1 rounded border bg-white hover:bg-slate-50 flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          コピー
                        </button>
                      </div>
                      <pre className="mt-3 text-xs whitespace-pre-wrap break-words text-slate-700">
                        {result?.nano_banana_prompts?.variants?.[k]}
                      </pre>
                    </div>
                  ))}
                </div>

                {/* Negative */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-800">Negative Prompt</p>
                    <button
                      type="button"
                      onClick={() => copyText(result?.nano_banana_prompts?.negative_prompt || "")}
                      className="text-xs px-2 py-1 rounded border bg-white hover:bg-slate-50 flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      コピー
                    </button>
                  </div>
                  <pre className="mt-3 text-xs whitespace-pre-wrap break-words text-slate-700">
                    {result?.nano_banana_prompts?.negative_prompt}
                  </pre>
                </div>
              </section>

              {/* Raw JSON */}
              <section className="border-t pt-6">
                <details className="text-xs text-slate-600">
                  <summary className="cursor-pointer hover:text-slate-800 transition-colors">▶ Raw JSON Data</summary>
                  <pre className="mt-4 p-4 bg-slate-900 text-slate-100 rounded-lg overflow-auto max-h-80">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </details>
              </section>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

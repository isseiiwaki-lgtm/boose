import { GoogleGenerativeAI } from "@google/generative-ai";
import * as cheerio from "cheerio";
import { NextResponse } from "next/server";

type PageText = { url: string; text: string; images: string[] };

export async function POST(req: Request) {
  try {
    const { companyName, url } = await req.json();

    if (!companyName || !url) {
      return NextResponse.json({ error: "URLと会社名は必須です" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "GEMINI_API_KEYが設定されていません" }, { status: 500 });
    }

    // 1) TOPを取得
    const top = await scrapeWebsite(url);

    // 2) TOPから下層候補を抽出（最大3つ）
    const extraPages = pickExtraPages(url, top.html);
    const extra: PageText[] = [];
    for (const p of extraPages) {
      const r = await scrapeWebsite(p);
      extra.push(r);
    }

    const pages: PageText[] = [top, ...extra];

    // 3) Gemini セットアップ
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash",
      generationConfig: { responseMimeType: "application/json" },
    });

    // 4) STEP1: HP本文から「会社メッセージ」を抽出（推測禁止）
  const step1Prompt = `
あなたは企業サイトの要点抽出係です。推測は禁止。
以下のページ本文だけを根拠に、会社のメッセージを抽出してください。
不明な場合は「不明」にしてください。

社名: ${companyName}
公式サイト: ${url}

ページ本文（URL / 本文 / 画像URL）:
${JSON.stringify(
  pages.map((p) => ({
    url: p.url,
    text: p.text.slice(0, 6000),
    images: p.images.slice(0, 12),
  })),
  null,
  2
)}

出力はJSONのみ（JSON以外は一切出力しない）:
{
  "company_name": "${companyName}",
  "website_url": "${url}",
  "hp_catch": "HP上のキャッチコピー（無ければ不明）",
  "hp_subcopy": "HP上の短い説明/一文要約（無ければ不明）",
  "value_points": ["強み/提供価値を3〜6個（本文根拠のみ。無ければ空配列）"],
  "services": ["サービス/メニューを4〜8個（本文根拠のみ。無ければ空配列）"],
  "photo_hints": ["写真にしたい内容を箇条書きで3〜8個（例：商品、実績、スタッフ、現場、サービス画面など）"],
  "image_urls": ["使えそうな画像URLを最大12（無ければ空配列）"],
  "brand_colors": { "main": "不明", "subs": [], "accents": [] }
}
`.trim();


    const step1Res = await model.generateContent(step1Prompt);
    const brief = safeParseJson(step1Res.response.text());

    // 5) STEP2: Nano Banana Pro 用プロンプト（固定仕様テンプレを必ず使う）
    const FIXED_TEMPLATE = `
展示会ブースのフォトリアル3Dモックアップ。展示ホール内（暗めの床と壁、黒い天井、天井スポットライト）。
ブースは2小間（3m×6m）。高さは2700mm以下（壁・パネル含めて2700を絶対に超えない）。上部装飾は一切なし（トラス無し、吊り物無し、上部看板無し、アーチ無し、フレーム上部の装飾無し）。
什器は2つだけ：①全面バックパネル（幅6000mm×高さ2700mm以内） ②展示会用カウンター（受付台）1台。
商談テーブル・椅子・棚・壁面棚・展示台・追加パネル・植物・カーペット等は置かない。
照明は上からスポットライト3か所のみ。バックパネルを均一に明るく照らす（影が強く出ない）。
バックパネルは情報量多めの企業壁面グラフィック。日本語中心で読みやすく、整ったグリッドレイアウト。
上段に大きなキャッチコピー（日本語）「{{CATCH}}」。その下に短い説明「{{SUBCOPY}}」。
中央は商品・サービス写真をふんだんに使用：写真6〜12枚を四角いグリッドでコラージュ（{{PHOTOS}}）。
左側に「強み/提供価値」3〜6項目（アイコン＋短い見出し＋2行以内の説明）。右側に「サービス/メニュー」4〜8枠（小写真＋見出し＋短文）。下段に「対応領域/導入の流れ/問い合わせ導線」をアイコンと短文で整列。
会社名「{{COMPANY}}」を明確に表示。ロゴは正確画像が無い前提なので“ロゴ配置枠”として扱い、歪ませない。
カウンター（受付台）は手前右寄りに1台（右側に寄せて配置、正面カメラでも右側に見える位置）。
。カウンター正面は「展示会用の印刷デザイン済みラップ（化粧シート）」で仕上げる。左にロゴ配置枠＋会社名（太字）、中央に短いキャッチ（8〜14文字、見出し級）。背景はブランドカラーの面＋余白多め、角丸パネル風の情報ブロック、細い罫線で整列。日本語のゴシック体でくっきり、印刷物のように高精細。QRコードやQR枠は一切入れない。
カウンター天板にもフルカラー印刷（写真2〜3枚＋短い見出し＋整ったレイアウト）。
カメラは真正面の正面図（フロントビュー）。左右対称でまっすぐ。カメラ高さは目線（約150cm）。レンズは35〜50mm相当で歪みを抑える。バックパネル全体とカウンター全体が画面内に収まる。16:9。人物なし。フォトリアル、高解像度、文字はくっきり。
`.trim();

    const NEGATIVE = `
truss, hanging sign, overhead banner, arch, canopy, ceiling decoration, tall structure over 2700mm,
extra furniture, meeting table, chairs, shelves, racks, showcases, partitions, side walls, additional counters,
plants, carpet lounge, luxury marble, gold, neon, flashy, clutter, messy layout, people, crowd, random logo,
wrong company name, misspelling, illegible text, English-only text,
fisheye, ultra wide, angled view, oblique view, three-quarter view, extreme perspective, warped typography
`.trim();

    const step2Prompt = `
あなたは画像生成プロンプト作成者です。
固定テンプレ（2小間=3m×6m / 高さ2700以下 / 上部装飾なし / 什器はバックパネル+カウンターのみ / 照明3灯 / カメラ正面 / 日本語中心）を絶対に変更してはいけません。

入力JSON（HP抽出結果）:
${JSON.stringify(brief, null, 2)}

使う固定テンプレ:
${FIXED_TEMPLATE}

置換ルール:
- {{COMPANY}} = company_name
- {{CATCH}} = hp_catch（不明なら「〇〇の価値を伝える」などの創作は禁止。必ず「不明」のままにする）
- {{SUBCOPY}} = hp_subcopy（不明なら不明）
- {{PHOTOS}} = image_urls があればURLを列挙し「これらの写真をメインに」と明記。無ければ photo_hints を日本語で具体化（例: サービス画面、実績写真、製品写真 等）

さらに、壁面の情報ブロックに入れる日本語テキスト案も作ってください（短い見出し＋短文）。

出力はJSONのみ:
{
  "single_best": "完成したNano Banana Pro用の日本語プロンプト全文",
  "wall_copy": {
    "headline_blocks": ["短い見出し 4〜8個"],
    "value_blocks": ["強み/提供価値 3〜6個（短文）"],
    "service_blocks": ["サービス/メニュー 4〜8個（短文）"]
  },
  "negative_prompt": "${NEGATIVE}",
  "variants": {
    "A": "single_bestの雰囲気違い（少しシャープ・直線的）",
    "B": "single_bestの雰囲気違い（少し信頼感・整然）",
    "C": "single_bestの雰囲気違い（少し導線強調）"
  }
}
`.trim();

    const step2Res = await model.generateContent(step2Prompt);
    const nano = safeParseJson(step2Res.response.text());

    // 6) UI用に返す（いまの画面に出せる構造）
    return NextResponse.json({
      company_name: companyName,
      website_url: url,
      extra_pages: extraPages,
      // 今後 event/image_style を使わないなら空でOK（画面側も対応済み）
      event: {
        industry: "",
        booth_size: "3m x 6m（2小間）",
        booth_type: "2小間",
        structure: "バックパネル（W6000×H2700以内）＋カウンターのみ、上部装飾なし",
        required_elements: ["全面バックパネル", "展示会用カウンター", "上から照明3か所", "正面カメラ"],
        ng: ["高さ2700mm超", "上部装飾", "什器追加（商談テーブル等）", "斜めカメラ/魚眼", "英語だらけ", "過剰に豪華"],
      },
      image_style: {
        style: "フォトリアル3D、企業ブース壁面（情報量多め）、日本語中心",
        lighting: "上からスポットライト3か所、均一で明るい",
        camera: "真正面フロントビュー（35〜50mm相当、歪み少）",
        quality: "高解像度、文字くっきり",
        text_rule: "日本語中心、短文、グリッド整列、読みやすい",
      },
      brand_brief: brief,
      nano_banana_prompts: nano,
      reference_pages: pages.map((p) => p.url),
      // デバッグ用（必要なら）
      debug_images: pages.flatMap((p) => p.images).slice(0, 24),
    });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json(
      { error: "分析中にエラーが発生しました", details: error?.message ?? String(error) },
      { status: 500 }
    );
  }
}

/** JSONパース保険 */
function safeParseJson(text: string) {
  const trimmed = (text ?? "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("JSONのパースに失敗しました");
  }
}

/** HTML → 本文テキスト＆画像URL抽出 */
async function scrapeWebsite(url: string): Promise<PageText & { html: string }> {
  const res = await fetch(url, { redirect: "follow" });
  const html = await res.text();
  const $ = cheerio.load(html);

  $("script, style, noscript").remove();

  const description = $("meta[name='description']").attr("content") || "";
  const text = ($("body").text() || "").replace(/\s+/g, " ").trim();

  // 画像URL抽出（同一ドメイン優先）
  const base = new URL(url);
  const imgs = new Set<string>();

  $("img[src]").each((_, el) => {
    const src = $(el).attr("src");
    if (!src) return;
    try {
      const u = new URL(src, base);
      // 画像っぽいものだけ
      if (!/\.(png|jpg|jpeg|webp|gif|svg)(\?|#|$)/i.test(u.pathname)) return;
      // 同一ドメイン優先（他ドメインも一応許可）
      imgs.add(u.toString());
    } catch {}
  });

  return {
    url,
    html,
    text: (description + "\n" + text).trim(),
    images: Array.from(imgs).slice(0, 20),
  };
}

/** TOPから下層候補（会社概要/サービス/製品/実績/採用/事例など）を最大3つ */
function pickExtraPages(baseUrl: string, html: string): string[] {
  const $ = cheerio.load(html);
  const base = new URL(baseUrl);

  const patterns = [
    /company|about|profile|corporate/i,
    /service|services|product|products/i,
    /works|case|portfolio|example|result/i,
    /recruit|careers|news|press/i,
  ];

  const candidates = new Set<string>();

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;

    let u: URL;
    try {
      u = new URL(href, base);
    } catch {
      return;
    }

    // 同一ドメインだけ
    if (u.origin !== base.origin) return;

    const s = u.toString();
    if (patterns.some((p) => p.test(s))) candidates.add(s);
  });

  return Array.from(candidates).slice(0, 3);
}

import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";
import { Batch } from "../batch/batch.model.js";
import { Crop } from "../crop/crop.model.js";

export type AssistantSource = "gemini" | "fallback";

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
] as const;
const GEMINI_REQUEST_TIMEOUT_MS = 15000;

interface BatchContext {
  id: string;
  title: string;
  crop: string;
  category: string;
  district: string;
  pricePerKg: number;
  availableKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  harvestDate: Date;
  harvestDateLabel: string;
  farmName: string;
}

interface CropRule {
  readonly key: string;
  readonly query: RegExp;
  readonly batch: RegExp;
  readonly labelBn: string;
  readonly labelEn: string;
}

const CROP_RULES: readonly CropRule[] = [
  {
    key: "mango",
    query: /\bmango(?:es)?\b|\baam\b|\bamer\b|আম/,
    batch: /mango/i,
    labelBn: "আম",
    labelEn: "mango",
  },
  {
    key: "lychee",
    query: /\blychee?s?\b|\blitchi\b|\blichu\b|লিচু/,
    batch: /lychee|litchi/i,
    labelBn: "লিচু",
    labelEn: "lychee",
  },
  {
    key: "rice",
    query: /\brice\b|\bchinigura\b|\bchal\b|\bpolao\b|চাল|চাউল|পোলাও|ধান/,
    batch: /rice|chinigura|polao/i,
    labelBn: "চাল",
    labelEn: "rice",
  },
  {
    key: "honey",
    query: /\bhoney\b|\bmodhu\b|মধু/,
    batch: /\bhoney\b(?!\s*queen)|\bmodhu\b/i,
    labelBn: "মধু",
    labelEn: "honey",
  },
  {
    key: "hilsha",
    query: /\bhilsha\b|\bhilsa\b|\bilish\b|\bfish\b|ইলিশ|মাছ/,
    batch: /hilsha|hilsa|fish/i,
    labelBn: "মাছ/ইলিশ",
    labelEn: "fish",
  },
  {
    key: "chili",
    query: /\bchili\b|\bchilli\b|\bmorich\b|মরিচ|লঙ্কা/,
    batch: /chili/i,
    labelBn: "মরিচ",
    labelEn: "chili",
  },
  {
    key: "onion",
    query: /\bonion\b|\bpeyaj\b|\bpiyaj\b|পেঁয়াজ|পিয়াজ/,
    batch: /onion/i,
    labelBn: "পেঁয়াজ",
    labelEn: "onion",
  },
  {
    key: "pineapple",
    query: /\bpineapple\b|\banaras\b|\banarosh\b|আনারস/,
    batch: /pineapple/i,
    labelBn: "আনারস",
    labelEn: "pineapple",
  },
];

const CATEGORY_RULES: ReadonlyArray<{
  readonly category: string;
  readonly query: RegExp;
}> = [
  { category: "Fruit", query: /\bfruit(?:s)?\b|ফল/ },
  { category: "Vegetable", query: /\bvegetable(?:s)?\b|সবজি|শাক/ },
  { category: "Fish", query: /\bfish\b|মাছ/ },
  { category: "Honey & Dairy", query: /\bhoney\b(?!\s*queen)|\bdairy\b|মধু|দুধ/ },
  { category: "Rice & Grain", query: /\brice\b|\bgrain(?:s)?\b|চাল|ধান/ },
  { category: "Spice", query: /\bspice(?:s)?\b|মসলা/ },
];

const DISTRICT_LABELS: ReadonlyArray<readonly [string, string]> = [
  ["বাগেরহাট", "Bagerhat"],
  ["বান্দরবান", "Bandarban"],
  ["বরগুনা", "Barguna"],
  ["বরিশাল", "Barishal"],
  ["ভোলা", "Bhola"],
  ["বগুড়া", "Bogura"],
  ["ব্রাহ্মণবাড়িয়া", "Brahmanbaria"],
  ["চাঁদপুর", "Chandpur"],
  ["চাঁপাইনবাবগঞ্জ", "Chapainawabganj"],
  ["চট্টগ্রাম", "Chattogram"],
  ["চুয়াডাঙ্গা", "Chuadanga"],
  ["কক্সবাজার", "Cox's Bazar"],
  ["কুমিল্লা", "Cumilla"],
  ["ঢাকা", "Dhaka"],
  ["দিনাজপুর", "Dinajpur"],
  ["ফরিদপুর", "Faridpur"],
  ["ফেনী", "Feni"],
  ["গাইবান্ধা", "Gaibandha"],
  ["গাজীপুর", "Gazipur"],
  ["গোপালগঞ্জ", "Gopalganj"],
  ["হবিগঞ্জ", "Habiganj"],
  ["জামালপুর", "Jamalpur"],
  ["যশোর", "Jashore"],
  ["ঝালকাঠি", "Jhalokati"],
  ["ঝিনাইদহ", "Jhenaidah"],
  ["জয়পুরহাট", "Joypurhat"],
  ["খাগড়াছড়ি", "Khagrachhari"],
  ["খুলনা", "Khulna"],
  ["কিশোরগঞ্জ", "Kishoreganj"],
  ["কুড়িগ্রাম", "Kurigram"],
  ["কুষ্টিয়া", "Kushtia"],
  ["লক্ষ্মীপুর", "Lakshmipur"],
  ["লালমনিরহাট", "Lalmonirhat"],
  ["মাদারীপুর", "Madaripur"],
  ["মাগুরা", "Magura"],
  ["মানিকগঞ্জ", "Manikganj"],
  ["মেহেরপুর", "Meherpur"],
  ["মৌলভীবাজার", "Moulvibazar"],
  ["মুন্সিগঞ্জ", "Munshiganj"],
  ["ময়মনসিংহ", "Mymensingh"],
  ["নওগাঁ", "Naogaon"],
  ["নড়াইল", "Narail"],
  ["নারায়ণগঞ্জ", "Narayanganj"],
  ["নরসিংদী", "Narsingdi"],
  ["নাটোর", "Natore"],
  ["নেত্রকোনা", "Netrokona"],
  ["নীলফামারী", "Nilphamari"],
  ["নোয়াখালী", "Noakhali"],
  ["পাবনা", "Pabna"],
  ["পঞ্চগড়", "Panchagarh"],
  ["পটুয়াখালী", "Patuakhali"],
  ["পিরোজপুর", "Pirojpur"],
  ["রাজবাড়ী", "Rajbari"],
  ["রাজশাহী", "Rajshahi"],
  ["রাঙ্গামাটি", "Rangamati"],
  ["রংপুর", "Rangpur"],
  ["সাতক্ষীরা", "Satkhira"],
  ["শরীয়তপুর", "Shariatpur"],
  ["শেরপুর", "Sherpur"],
  ["সিরাজগঞ্জ", "Sirajganj"],
  ["সুনামগঞ্জ", "Sunamganj"],
  ["সিলেট", "Sylhet"],
  ["টাঙ্গাইল", "Tangail"],
  ["ঠাকুরগাঁও", "Thakurgaon"],
];

const STORAGE_TIPS: Record<string, { bn: string; en: string }> = {
  mango: {
    bn: "পাকা আম ধোয়ার আগে ঘরের ঠান্ডা-বাতাস চলাচল করা জায়গায় খবরের কাগজে মুড়ে ২–৩ দিন রাখুন। ফ্রিজে রাখলে পলিথিনে ভরে ৫–৭ দিন ভালো থাকে।",
    en: "Keep ripe mangoes unwrapped in newspaper in a cool, ventilated spot for 2–3 days. For longer storage, refrigerate in an airtight container for 5–7 days and wash only before eating.",
  },
  lychee: {
    bn: "লিচু ভেজা কাপড়ে মুড়ে ফ্রিজে ৩–৫ দিন রাখা যায়। ধোয়ার পর বেশি দিন রাখবেন না; পচা লিচু সাথে সাথে আলাদা করুন।",
    en: "Wrap lychees in a damp cloth and refrigerate for 3–5 days. Do not wash before storing, and remove spoiled fruit immediately.",
  },
  rice: {
    bn: "চাল শুষ্ক ও বাতাসবদ্ধ পাত্রে ঠান্ডা জায়গায় রাখুন। রোদ ও আর্দ্রতা থেকে দূরে রাখলে ৬ মাসের বেশি ভালো থাকে।",
    en: "Store rice in an airtight container in a cool, dry place away from sunlight and moisture; it stays fresh for 6+ months.",
  },
  honey: {
    bn: "খাঁটি মধু কাঁচ বা ফুড-গ্রেড প্লাস্টিকের বয়ামে স্বাভাবিক তাপমাত্রায় শুকনো জায়গায় রাখুন। ফ্রিজে রাখার দরকার নেই; ভেজা চামচ ব্যবহার করবেন না।",
    en: "Keep pure honey in a clean glass or food-grade jar at room temperature in a dry place. No refrigeration needed, and never use a wet spoon.",
  },
  hilsha: {
    bn: "ইলিশ পরিষ্কার করে পানি ঝরিয়ে কাগজে মুড়ে ফ্রিজে ১–২ দিন বা ফ্রিজারে ১–২ মাস রাখুন। বেশি সময় পানিতে ভিজিয়ে রাখবেন না।",
    en: "Clean and pat dry hilsha, wrap in paper, and refrigerate for 1–2 days or freeze for 1–2 months. Avoid soaking it in water for long.",
  },
  chili: {
    bn: "শুকনো মরিচ বাতাসবদ্ধ পাত্রে শুষ্ক জায়গায় রাখুন; রোদে দিলে রং ও ঘ্রাণ নষ্ট হয়। কাঁচা মরিচ ফ্রিজে ১–২ সপ্তাহ থাকে।",
    en: "Store dried chili in an airtight jar in a dry place away from sunlight to protect color and aroma. Fresh chili lasts 1–2 weeks refrigerated.",
  },
  onion: {
    bn: "পেঁয়াজ জালের বস্তায় বা ঝুড়িতে ঠান্ডা, শুষ্ক ও বাতাস চলাচল করা জায়গায় রাখুন। আলু থেকে আলাদা রাখলে ২–৩ সপ্তাহের বেশি ভালো থাকে।",
    en: "Keep onions in a mesh bag or basket in a cool, dry, ventilated spot. Store away from potatoes to make them last 2–3+ weeks.",
  },
  pineapple: {
    bn: "কাটা না করা আনারস ঘরের তাপমাত্রায় ২–৩ দিন রাখা যায়। কাটার পর বাতাসবদ্ধ বাটিতে ফ্রিজে ২–৩ দিন ভালো থাকে।",
    en: "Whole pineapple keeps 2–3 days at room temperature. Once cut, refrigerate in an airtight box for 2–3 days.",
  },
};

const STOP_WORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "which", "what", "show", "me",
  "i", "need", "want", "of", "for", "to", "in", "on", "at", "and", "or", "with",
  "from", "can", "do", "does", "how", "best", "good", "right", "now", "open",
  "batch", "batches", "harvest", "harvests", "kg", "kgs", "under", "below",
  "budget", "please", "about", "any", "this", "month", "fresh", "available",
  "price", "per", "have", "has", "there", "you", "your", "my", "should", "pre",
  "order", "preorder", "buy", "healthy", "cheap", "affordable", "list", "tell",
  "find", "get", "give", "near", "district", "farm", "farmer", "farmers",
  "today", "right", "also", "more", "than", "less", "within", "maximum", "max",
  "কোন", "কত", "টাকা", "টাকার", "আছে", "আমাকে", "দাও", "ব্যাচ", "ব্যাচগুলো",
  "দাম", "কেজি", "ভালো", "ভাল", "নিতে", "চাই", "খোলা", "এখন", "কি", "কী",
  "এবং", "বা", "এর", "জন্য", "থেকে", "সব", "একটা", "আমার", "আমি", "আমাদের",
  "কিভাবে", "কীভাবে", "করব", "বলুন", "জানতে", "একটু", "দয়া", "করে", "যে",
  "সাথে", "মিলে", "মতো", "এমন", "এখানে", "কোথায়", "পারি", "পারব",
]);

function getGeminiClient(): GoogleGenAI | null {
  if (!env.geminiApiKey) return null;
  return new GoogleGenAI({
    apiKey: env.geminiApiKey,
    httpOptions: {
      apiVersion: "v1beta",
      timeout: GEMINI_REQUEST_TIMEOUT_MS,
      retryOptions: { attempts: 1 },
    },
  });
}

function getGeminiModels(): string[] {
  return [...new Set([env.geminiModel, ...GEMINI_FALLBACK_MODELS])];
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatBatchDate(date: Date): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toBatchContext(batch: {
  _id: unknown;
  title: string;
  cropName: string;
  category: string;
  district: string;
  pricePerKg: number;
  availableKg: number;
  minOrderKg: number;
  deliveryCharge: number;
  harvestDate: Date;
  farmName: string;
}): BatchContext {
  return {
    id: String(batch._id),
    title: batch.title,
    crop: batch.cropName,
    category: batch.category,
    district: batch.district,
    pricePerKg: batch.pricePerKg,
    availableKg: batch.availableKg,
    minOrderKg: batch.minOrderKg,
    deliveryCharge: batch.deliveryCharge,
    harvestDate: batch.harvestDate,
    harvestDateLabel: formatBatchDate(batch.harvestDate),
    farmName: batch.farmName,
  };
}

function normalizeDigits(text: string): string {
  const bnDigits = "০১২৩৪৫৬৭৮৯";
  return text.replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch)));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractBudget(question: string): number | null {
  const patterns = [
    /(?:under|below|less than|max(?:imum)?|within|budget(?: is)?|cheaper than)\s*(?:bdt|tk|taka|৳)?\s*(\d[\d,]*)/i,
    /(\d[\d,]*)\s*(?:bdt|tk|taka|৳)?\s*(?:or less|max(?:imum)?|within|এর মধ্যে|টাকার মধ্যে|টাকার নিচে|নিচে|মধ্যে)/i,
    /(?:নিচে|মধ্যে|কম)\s*(?:দামে|টাকার)?\s*(\d[\d,]*)/i,
  ];

  for (const pattern of patterns) {
    const match = question.match(pattern);
    if (match) {
      const value = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(value) && value > 0) return value;
    }
  }
  return null;
}

function extractQuantity(question: string): number | null {
  const match = question.match(/(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilogram|কেজি|কিলো)/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function detectCrops(question: string): CropRule[] {
  const cleaned = question.replace(/আমি|আমার|আমাদের|আমাকে|আমরা|আমারও/g, " ");
  return CROP_RULES.filter((rule) => rule.query.test(cleaned));
}

function detectDistricts(question: string): string[] {
  const found: string[] = [];
  for (const [bn, en] of DISTRICT_LABELS) {
    const englishPattern = new RegExp(`\\b${escapeRegExp(en)}\\b`, "i");
    if (question.includes(bn) || englishPattern.test(question)) {
      found.push(en);
    }
  }
  return found;
}

function batchSearchText(batch: BatchContext): string {
  return `${batch.title} ${batch.crop} ${batch.category} ${batch.district}`;
}

function matchesCrop(batch: BatchContext, crop: CropRule): boolean {
  return crop.batch.test(`${batch.crop} ${batch.title}`);
}

function formatBatchLine(batch: BatchContext, bangla: boolean): string {
  if (bangla) {
    return `• ${batch.title} — ${batch.district} | ৳${batch.pricePerKg.toLocaleString("en-US")}/কেজি | বাকি ${batch.availableKg.toLocaleString("en-US")} কেজি | সর্বনিম্ন ${batch.minOrderKg.toLocaleString("en-US")} কেজি | হারভেস্ট: ${batch.harvestDateLabel}`;
  }
  return `• ${batch.title} — ${batch.district} | BDT ${batch.pricePerKg.toLocaleString("en-US")}/kg | ${batch.availableKg.toLocaleString("en-US")} kg left | min ${batch.minOrderKg.toLocaleString("en-US")} kg | harvest: ${batch.harvestDateLabel}`;
}

function buildGreeting(bangla: boolean): string {
  return bangla
    ? "আসসালামু আলাইকুম! আমি কৃষিহাট হারভেস্ট অ্যাসিস্ট্যান্ট। বাংলা বা ইংরেজিতে প্রশ্ন করুন — খোলা হারভেস্ট ব্যাচ, দাম, জেলা, সর্বনিম্ন অর্ডার পরিমাণ, বাজেট বা ফসল সংরক্ষণের নিয়ম সব উত্তর বাংলায় জানাব।"
    : "Hello! I am the KrishiHaat Harvest Assistant. Ask me in Bangla or English about open harvest batches, prices, districts, minimum order quantity, budget, or crop storage tips.";
}

function buildOrderHelp(bangla: boolean): string {
  return bangla
    ? "প্রি-অর্ডার করার নিয়ম:\n1. /batches পেজে খোলা হারভেস্ট ব্যাচ বেছে নিন।\n2. ব্যাচের সর্বনিম্ন অর্ডার পরিমাণের সমান বা বেশি কেজি দিন।\n3. ফোন নম্বর, জেলা ও ডেলিভারি ঠিকানা দিয়ে অর্ডার করুন।\n4. SSLCommerz (bKash / Nagad / কার্ড) দিয়ে পেমেন্ট সম্পন্ন করুন।\nপেমেন্ট সফল হলে ব্যাচের স্টক কমে যাবে এবং অর্ডারের স্টেটাস ড্যাশবোর্ডে দেখা যাবে।"
    : "How to pre-order:\n1. Pick an open harvest batch on /batches.\n2. Enter a quantity at or above the batch's minimum order.\n3. Provide your phone number, district, and delivery address.\n4. Complete payment via SSLCommerz (bKash / Nagad / card).\nOnce payment succeeds, stock is reserved and the order status appears in your dashboard.";
}

function buildStorageAnswer(question: string, bangla: boolean): string | null {
  if (
    !/\b(?:store|storage|storing|preserve|keep|fridge|refrigerat(?:e|or)|shelf life)\b|সংরক্ষণ|রাখ|ফ্রিজ|নষ্ট|টিকবে|কতদিন|তাজা/i.test(
      question
    )
  ) {
    return null;
  }

  const crops = detectCrops(question);
  if (crops.length > 0) {
    const tip = STORAGE_TIPS[crops[0].key];
    if (tip) {
      return bangla
        ? `সংরক্ষণের নিয়ম (${crops[0].labelBn}):\n${tip.bn}\n\nআরও কোনো ফসলের সংরক্ষণ নিয়ম জানতে চাইলে নাম বলুন।`
        : `Storage tip for ${crops[0].labelEn}:\n${tip.en}\n\nAsk me about any other crop for more storage tips.`;
    }
  }

  return bangla
    ? "সাধারণ নিয়ম: ফল ও মাছ-মাংস ফ্রিজে, চাল-ডাল ও মসলা শুষ্ক বাতাসবদ্ধ পাত্রে, আর মধু স্বাভাবিক তাপমাত্রায় শুকনো জায়গায় রাখুন। কোন ফসলের নাম বললে তার বিস্তারিত সংরক্ষণ নিয়ম জানিয়ে দেব।"
    : "General rule: refrigerate fruits and fish/meat, keep rice, pulses, and spices in dry airtight containers, and store honey at room temperature in a dry place. Tell me a specific crop for detailed storage tips.";
}

function buildNoOpenBatches(bangla: boolean): string {
  return bangla
    ? "এই মুহূর্তে কৃষিহাটে কোনো খোলা হারভেস্ট ব্যাচ নেই। নতুন ব্যাচ এলে /batches পেজে দেখা যাবে — একটু পরে আবার চেষ্টা করুন।"
    : "There are no open harvest batches on KrishiHaat right now. New batches will appear on /batches — please check back soon.";
}

function buildLocalAnswer(rawQuestion: string, batches: BatchContext[]): string {
  // The Harvest Assistant always answers in Bangla, regardless of input language.
  const bangla = true;
  const question = normalizeDigits(rawQuestion).toLowerCase().trim();

  const greetingPattern =
    /^(?:hi|hello|hey|salam|assalamu alaikum|assalam o alaikum|হাই|হ্যালো|হ্যালো!|আসসালামু আলাইকুম|সালাম)[\s!.,]*$/i;
  const helpPattern =
    /\b(?:what can you do|how (?:do|can) i (?:pre-?order|order|buy|pay)|how does.*work)\b|কিভাবে.*(?:অর্ডার|কিন|নিব|পেমেন্ট)|(?:অর্ডার|কেনাকাটা).*কিভাবে|কি করতে পার/;

  if (greetingPattern.test(question)) {
    return buildGreeting(bangla);
  }
  if (helpPattern.test(question)) {
    return buildOrderHelp(bangla);
  }

  const storageAnswer = buildStorageAnswer(question, bangla);
  if (storageAnswer) return storageAnswer;

  if (batches.length === 0) {
    return buildNoOpenBatches(bangla);
  }

  const cropRules = detectCrops(question);
  const requestedDistricts = detectDistricts(question);
  const requestedCategories = CATEGORY_RULES.filter((rule) =>
    rule.query.test(question)
  ).map((rule) => rule.category);

  let candidates = [...batches];
  if (cropRules.length > 0) {
    candidates = candidates.filter((batch) =>
      cropRules.some((crop) => matchesCrop(batch, crop))
    );
  }
  if (requestedDistricts.length > 0) {
    candidates = candidates.filter((batch) =>
      requestedDistricts.includes(batch.district)
    );
  }

  if (candidates.length === 0) {
    const requestedCropLabels = cropRules.map((c) => (bangla ? c.labelBn : c.labelEn));
    const cropPhrase = requestedCropLabels.length
      ? bangla
        ? `${requestedCropLabels.join(" বা ")} `
        : `${requestedCropLabels.join(" or ")} `
      : "";
    const districtLabel = requestedDistricts
      .map(
        (district) =>
          DISTRICT_LABELS.find(([, english]) => english === district)?.[0] ??
          district
      )
      .join(", ");
    const intro = `দুঃখিত, ${
      districtLabel ? `${districtLabel} জেলায় ` : ""
    }${cropPhrase}এখন কোনো খোলা ব্যাচ নেই।`;

    // Suggest alternatives: same crop in other districts first, then same district with other crops.
    let alternatives: BatchContext[] = [];
    if (cropRules.length > 0) {
      alternatives = batches.filter((batch) =>
        cropRules.some((crop) => matchesCrop(batch, crop))
      );
    }
    if (alternatives.length === 0 && requestedDistricts.length > 0) {
      alternatives = batches.filter((batch) =>
        requestedDistricts.includes(batch.district)
      );
    }
    if (alternatives.length === 0) {
      alternatives = [...batches].sort(
        (a, b) => a.harvestDate.getTime() - b.harvestDate.getTime()
      );
    }

    const title = bangla
      ? cropRules.length > 0 || requestedDistricts.length > 0
        ? "তবে এই ব্যাচগুলো এখন খোলা আছে:"
        : "এই মুহূর্তে খোলা ব্যাচগুলো:"
      : cropRules.length > 0 || requestedDistricts.length > 0
        ? "However, these batches are open right now:"
        : "Here are the batches that are open right now:";
    const footer = bangla
      ? "প্রি-অর্ডার করতে /batches পেজে যান।"
      : "Visit /batches to pre-order.";

    return `${intro}\n\n${title}\n${alternatives
      .slice(0, 3)
      .map((batch) => formatBatchLine(batch, bangla))
      .join("\n")}\n\n${footer}`;
  }

  // Relevance scoring for free-text terms.
  const searchTokens = question
    .split(/[^a-z0-9\u0980-\u09FF]+/)
    .filter(
      (token) =>
        token.length >= 3 &&
        !STOP_WORDS.has(token) &&
        !/^\d+$/.test(token)
    );
  const scoreBatch = (batch: BatchContext): number => {
    const text = batchSearchText(batch).toLowerCase();
    let score = 0;
    for (const token of searchTokens) {
      if (text.includes(token)) score += 2;
    }
    for (const category of requestedCategories) {
      if (batch.category === category) score += 3;
    }
    return score;
  };

  const budget = extractBudget(question);
  let budgetNote = "";
  if (budget !== null) {
    const withinBudget = candidates.filter(
      (batch) => batch.pricePerKg <= budget
    );
    if (withinBudget.length === 0) {
      const cheapest = [...candidates].sort(
        (a, b) => a.pricePerKg - b.pricePerKg
      )[0];
      const header = bangla
        ? `৳${budget.toLocaleString("en-US")}/কেজি বা তার কম দামের কোনো খোলা ব্যাচ নেই। সবচেয়ে কম দামের ব্যাচ:`
        : `No open batch is priced at or below BDT ${budget.toLocaleString("en-US")}/kg. The cheapest matching batch is:`;
      return `${header}\n${formatBatchLine(cheapest, bangla)}\n\n${
        bangla
          ? "প্রি-অর্ডার করতে /batches পেজে যান।"
          : "Visit /batches to pre-order."
      }`;
    }
    candidates = withinBudget;
    budgetNote = bangla
      ? `৳${budget.toLocaleString("en-US")}/কেজি বা তার কম দামের ব্যাচ:`
      : `Batches priced at or below BDT ${budget.toLocaleString("en-US")}/kg:`;
  }

  const quantity = extractQuantity(question);
  const feasible = candidates.filter(
    (batch) =>
      quantity === null ||
      (quantity >= batch.minOrderKg && quantity <= batch.availableKg)
  );
  const quantityFeasible = quantity === null || feasible.length > 0;
  if (quantity !== null && feasible.length > 0) {
    candidates = feasible;
  }

  candidates.sort((a, b) => {
    const scoreDiff = scoreBatch(b) - scoreBatch(a);
    if (scoreDiff !== 0) return scoreDiff;
    return a.harvestDate.getTime() - b.harvestDate.getTime();
  });

  const top = candidates.slice(0, 5);
  const isFiltered =
    cropRules.length > 0 ||
    requestedDistricts.length > 0 ||
    budget !== null ||
    quantity !== null ||
    requestedCategories.length > 0;

  let intro: string;
  if (budgetNote) {
    intro = budgetNote;
  } else if (isFiltered) {
    intro = bangla
      ? "আপনার প্রশ্নের সাথে মেলে এমন খোলা হারভেস্ট ব্যাচ:"
      : "Here are the open harvest batches that match your question:";
  } else {
    intro = bangla
      ? "এই মুহূর্তে খোলা থাকা হারভেস্ট ব্যাচগুলো:"
      : "Here are the open harvest batches on KrishiHaat right now:";
  }

  const lines = top.map((batch) => formatBatchLine(batch, bangla));
  const extras: string[] = [];

  if (quantity !== null) {
    if (quantityFeasible) {
      const best = top[0];
      const total = quantity * best.pricePerKg + best.deliveryCharge;
      extras.push(
        bangla
          ? `${quantity.toLocaleString("en-US")} কেজির আনুমানিক মোট (ডেলিভারি চার্জসহ): ৳${total.toLocaleString("en-US")} — ${best.title}`
          : `Estimated total for ${quantity.toLocaleString("en-US")} kg including delivery: BDT ${total.toLocaleString("en-US")} — ${best.title}`
      );
    } else {
      extras.push(
        bangla
          ? `উল্লেখ্য, ${quantity.toLocaleString("en-US")} কেজি দিয়ে সরাসরি মেলে এমন ব্যাচ নেই (সর্বনিম্ন অর্ডার বা স্টকের সীমা)।`
          : `Note: no batch can fulfil exactly ${quantity.toLocaleString("en-US")} kg right now due to minimum-order or stock limits.`
      );
    }
  }

  if (requestedCategories.length > 0 && cropRules.length === 0) {
    const categoryHits = candidates.filter((batch) =>
      requestedCategories.includes(batch.category)
    );
    if (categoryHits.length > 0 && categoryHits.length < top.length) {
      // Re-rank requested categories first (already scored); no extra note needed.
    }
  }

  const footer = bangla
    ? "প্রি-অর্ডার করতে /batches পেজে যান, অথবা নির্দিষ্ট ব্যাচের নাম ধরে জিজ্ঞেস করুন।"
    : "Visit /batches to pre-order, or ask me about a specific batch by name.";

  return [intro, ...lines, ...extras, footer].join("\n");
}

export async function askHarvestAssistant(question: string): Promise<{
  answer: string;
  source: AssistantSource;
}> {
  const [openBatches, activeCrops] = await Promise.all([
    Batch.find({ status: "open", availableKg: { $gt: 0 } })
      .sort({ harvestDate: 1 })
      .limit(30)
      .lean(),
    Crop.find({ isActive: true }).limit(50).lean(),
  ]);

  const batchContext = openBatches.map(toBatchContext);
  const cropNames = activeCrops
    .map((crop) => `${crop.name} (${crop.season})`)
    .join(", ");

  const client = getGeminiClient();
  if (!client) {
    return {
      answer: buildLocalAnswer(question, batchContext),
      source: "fallback",
    };
  }

  const liveBatchData = batchContext.map((batch) => ({
    id: batch.id,
    title: batch.title,
    crop: batch.crop,
    category: batch.category,
    district: batch.district,
    pricePerKg: batch.pricePerKg,
    availableKg: batch.availableKg,
    minOrderKg: batch.minOrderKg,
    deliveryChargeBdt: batch.deliveryCharge,
    harvestDate: batch.harvestDateLabel,
    farmName: batch.farmName,
  }));

  const contents = `User question: "${question}"

Live open harvest batches on KrishiHaat:
${JSON.stringify(liveBatchData, null, 2)}

Active seasonal crops: ${cropNames || "None listed right now."}`;

  for (const model of getGeminiModels()) {
    try {
      const response = await client.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction:
            "You are KrishiHaat Harvest Assistant, a helpful agricultural produce guide for a Bangladeshi farm-to-home harvest pre-order platform. ALWAYS reply entirely in Bangla (Bengali), even if the user writes in English or Banglish; never use English field labels like Title, District, Price, Available — use Bangla labels (ব্যাচ, জেলা, দাম, মজুদ, সর্বনিম্ন অর্ডার, হার্ভেস্টের তারিখ). Keep only batch titles, proper nouns, numbers, and the /batches path as-is. Use ONLY the provided live batches for claims about availability, price, district, minimum order, delivery charge, and harvest date; never invent batches or prices. When recommending batches, include title, district, price per kg, available kg, minimum order kg, and harvest date, and mention that pre-orders are placed at /batches. For budget questions, interpret the budget as price per kg unless the user clearly means total cost. If no live batch matches, say so honestly and suggest open alternatives. You may also give practical storage or recipe advice for Bangladeshi seasonal crops. Keep replies concise and friendly. Use plain text with '•' bullets; do not use markdown tables or headings.",
          temperature: 0.4,
        },
      });

      const text = response.text?.trim();
      if (text) {
        return { answer: text, source: "gemini" };
      }
      console.error(`[ai] Gemini model ${model} returned an empty response.`);
    } catch (error) {
      console.error(
        `[ai] Gemini model ${model} failed: ${errorMessage(error)}`
      );
    }
  }

  return {
    answer: buildLocalAnswer(question, batchContext),
    source: "fallback",
  };
}

export async function generateBatchDescription(input: {
  cropName: string;
  district: string;
  keywords?: string;
}): Promise<{ description: string; source: AssistantSource }> {
  const client = getGeminiClient();
  const fallback = `Freshly harvested ${input.cropName} grown in ${input.district}. Hand-picked at peak ripeness by our verified farming cooperative, carefully graded, and packed in ventilated crates for direct farm-to-home delivery.${input.keywords ? ` Highlights: ${input.keywords}.` : ""}`;

  if (!client) {
    return { description: fallback, source: "fallback" };
  }

  try {
    const response = await client.models.generateContent({
      model: env.geminiModel,
      contents: `Write a compelling 2-3 sentence harvest batch description for a Bangladeshi farmer cooperative selling "${input.cropName}" from "${input.district}". Keywords/notes: "${input.keywords || "fresh, chemical-free, direct harvest"}". Keep it trustworthy and concise.`,
      config: {
        systemInstruction:
          "You write clear, authentic product descriptions for Bangladeshi farm-to-home harvest batches on KrishiHaat.",
        temperature: 0.6,
      },
    });

    return {
      description: response.text?.trim() || fallback,
      source: "gemini",
    };
  } catch {
    return { description: fallback, source: "fallback" };
  }
}

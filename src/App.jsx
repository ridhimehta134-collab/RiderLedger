import { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

const KEY = "riderledger-records-v3";

const WORKERS = [
  { value: "delivery", label: "Delivery partner", unit: "deliveries" },
  { value: "bike_taxi", label: "Bike-taxi driver", unit: "rides" },
  { value: "courier", label: "Parcel courier", unit: "parcels" },
  { value: "driver", label: "Ride-hailing driver", unit: "trips" },
  { value: "other", label: "Other gig worker", unit: "jobs" }
];

const PLATFORMS = [
  "Swiggy", "Zomato", "Blinkit", "Zepto", "Amazon Flex",
  "Shadowfax", "Delhivery", "Ekart", "XpressBees",
  "Rapido", "Uber", "Ola", "Porter", "Urban Company",
  "Other / Independent"
];

const CATEGORIES = [
  "Fuel", "Food", "Vehicle maintenance",
  "Mobile recharge", "Parking / toll", "Other"
];

const EN = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20
};

const HI = {
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4,
  "पाँच": 5, "पांच": 5, "छह": 6, "सात": 7,
  "आठ": 8, "नौ": 9, "दस": 10, "ग्यारह": 11,
  "बारह": 12, "तेरह": 13, "चौदह": 14,
  "पंद्रह": 15, "सोलह": 16, "सत्रह": 17,
  "अठारह": 18, "उन्नीस": 19, "बीस": 20,
  "इक्कीस": 21, "बाईस": 22, "तेईस": 23,
  "चौबीस": 24, "पच्चीस": 25, "तीस": 30,
  "चालीस": 40, "पचास": 50, "साठ": 60
};

const ROMAN = {
  ek: 1, aik: 1, do: 2, teen: 3, char: 4,
  chaar: 4, paanch: 5, panch: 5, cheh: 6,
  chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, barah: 12, terah: 13, chaudah: 14,
  pandrah: 15, solah: 16, satrah: 17, atharah: 18,
  unnis: 19, bees: 20, ikkis: 21, bais: 22,
  teis: 23, chaubis: 24, pachis: 25, tees: 30
};

const SAMPLE_RECORDS = [
  {
    id: "sample-1",
    kind: "income",
    title: "Platform earnings",
    amount: 650,
    platform: "Swiggy",
    worker: "delivery",
    detail: "Sample income",
    createdAt: new Date().toISOString(),
    sample: true
  },
  {
    id: "sample-2",
    kind: "expense",
    title: "Fuel expense",
    amount: 150,
    category: "Fuel",
    platform: "Swiggy",
    worker: "delivery",
    detail: "Sample expense",
    createdAt: new Date().toISOString(),
    sample: true
  },
  {
    id: "sample-3",
    kind: "job",
    title: "Completed deliveries",
    count: 5,
    unit: "deliveries",
    platform: "Swiggy",
    worker: "delivery",
    detail: "Sample work entry",
    createdAt: new Date().toISOString(),
    sample: true
  }
];

function readEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(saved)) return saved;
  } catch (error) {
    console.error("Could not read saved records:", error);
  }
  return SAMPLE_RECORDS;
}

const cash = value =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;

function normalise(text) {
  return text
    .toLowerCase()
    .replace(/[०-९]/g, digit => "0123456789"["०१२३४५६७८९".indexOf(digit)])
    .replace(/़/g, "")
    .replace(/[।,!?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function numberWords(text) {
  const s = normalise(text);

  // Prefer a complete grouped numeric value, e.g. 50 000 or 50,000.
  const grouped = s.match(/\b\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?\b/);
  if (grouped) return Number(grouped[0].replace(/[ ,]/g, ""));
  const numeric = s.match(/\b\d+(?:\.\d+)?\b/);
  if (numeric) return Number(numeric[0]);

  const words = s.match(/[a-z]+|[\u0900-\u097f]+/g) || [];
  const small = {
    ...EN,
    thirty: 30, forty: 40, fifty: 50, sixty: 60,
    seventy: 70, eighty: 80, ninety: 90,
    sau: 100, so: 100, hundred: 100,
    hazaar: 1000, hajar: 1000, thousand: 1000,
    "सौ": 100, "हज़ार": 1000, "हजार": 1000,
    "पचास": 50, "सत्तर": 70, "अस्सी": 80, "नब्बे": 90
  };
  let total = 0;
  let current = 0;
  let found = false;
  for (const word of words) {
    const value = small[word] ?? HI[word] ?? ROMAN[word];
    if (value === undefined) continue;
    found = true;
    if (value === 100) current = (current || 1) * 100;
    else if (value === 1000) {
      total += (current || 1) * 1000;
      current = 0;
    } else current += value;
  }
  return found ? total + current : null;
}

function findNumberNear(text, pattern) {
  const match = text.match(pattern);
  if (!match) return null;
  return numberWords(match[1]);
}

function findAmount(text) {
  const s = normalise(text);
  const digit = String.raw`(\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)`;
  const currency = String.raw`(?:₹|rs\.?|inr|rupees?|रुपये?|रुपया|रु)`;

  // Currency marker before or after a numeric amount, including 50 000.
  const currencyPatterns = [
    new RegExp(`${currency}\\s*${digit}`, "i"),
    new RegExp(`${digit}\\s*${currency}`, "i")
  ];
  for (const pattern of currencyPatterns) {
    const match = s.match(pattern);
    if (match) {
      const raw = match.slice(1).find(part => part && /\d/.test(part));
      if (raw) return Number(raw.replace(/[ ,]/g, ""));
    }
  }

  // Amounts do not require the speaker to say "rupees".
  const amountVerbs = String.raw`(?:earned|earn|earning|owned|own|made|received|got|income|payout|kamaye|kamaya|kamai|kamayein|kamaye|कमाए|कमाया|कमाई|कमाएंगे|कमाएगी|कमाएगा|मिले|मिला|कमाया)`;
  const afterVerb = new RegExp(`${amountVerbs}\\s+(?:about\\s+|around\\s+)?(${digit}|[a-z]+(?:\\s+[a-z]+){0,2}|[\\u0900-\\u097f]+(?:\\s+[\\u0900-\\u097f]+){0,2})`, "i");
  const match = s.match(afterVerb);
  if (match) {
    const amount = numberWords(match[1]);
    if (amount !== null) return amount;
  }

  // Hindi/Hinglish constructions: "छह सौ ... कमाए", "chhe sau kamaye".
  const beforeVerb = new RegExp(`((?:\\d{1,3}(?:[ ,]\\d{3})*|[a-z]+(?:\\s+[a-z]+){0,2}|[\\u0900-\\u097f]+(?:\\s+[\\u0900-\\u097f]+){0,2}))\\s+(?:रुपये?|रुपया|रु|rupees?|rs\\.?|inr)?\\s*${amountVerbs}`, "i");
  const before = s.match(beforeVerb);
  if (before) {
    const amount = numberWords(before[1]);
    if (amount !== null) return amount;
  }

  // Numeric amount anywhere in a clear earnings/expense command.
  if (new RegExp(amountVerbs, "i").test(s) || /spent|paid|kharch|खर्च/i.test(s)) {
    const numeric = s.match(new RegExp(digit));
    if (numeric) return Number(numeric[1].replace(/[ ,]/g, ""));
    const words = s.match(/[a-z]+|[\\u0900-\\u097f]+/g) || [];
    for (let i = 0; i < words.length; i++) {
      const value = numberWords(words.slice(i, i + 3).join(" "));
      if (value !== null) return value;
    }
  }
  return null;
}

function detectPlatform(text, fallback) {
  const s = normalise(text);
  // Speech-to-text commonly renders Zomato as tomato/tamatar in Hindi.
  const zomatoAliases = /\b(?:zomato|tomato|tamato|tamatar)\b|टमाटर|टमाटो|टोमाटो|जोमैटो|जोमाटो/iu;
  if (zomatoAliases.test(s)) return "Zomato";

  const swiggyAliases = /\bswiggy\b|स्विगी/iu;
  if (swiggyAliases.test(s)) return "Swiggy";

  return PLATFORMS.find(platform =>
    s.includes(platform.toLowerCase())
  ) || fallback;
}

function detectWorker(text, fallback) {
  const s = text.toLowerCase();

  if (/bike.?taxi|rapido|बाइक टैक्सी|रैपिडो/.test(s)) {
    return "bike_taxi";
  }

  if (/parcel|courier|amazon flex|shadowfax|delhivery|ekart|xpressbees|पार्सल|कूरियर/.test(s)) {
    return "courier";
  }

  if (/uber|ola|ride.?hail|cab|taxi|ट्रिप|सवारी/.test(s)) {
    return "driver";
  }

  if (/delivery|deliveries|swiggy|zomato|blinkit|zepto|डिलीवरी|ऑर्डर/.test(s)) {
    return "delivery";
  }

  return fallback;
}

function detectCategory(text) {
  const s = text.toLowerCase();

  if (/fuel|petrol|diesel|पेट्रोल|डीजल|ईंधन/.test(s)) return "Fuel";
  if (/food|lunch|dinner|breakfast|खाना|भोजन/.test(s)) return "Food";
  if (/repair|service|puncture|tyre|tire|maintenance|मरम्मत|सर्विस/.test(s)) {
    return "Vehicle maintenance";
  }
  if (/recharge|mobile|internet|रिचार्ज|मोबाइल/.test(s)) {
    return "Mobile recharge";
  }
  if (/parking|toll|पार्किंग|टोल/.test(s)) return "Parking / toll";

  return "Other";
}
function parseCommand(original, defaults) {
  const text = normalise(original);

  if (!text) {
    return { error: "Please enter a work update first." };
  }

  const worker = detectWorker(text, defaults.worker);
  const platform = detectPlatform(text, defaults.platform);

  const workerUnit =
    WORKERS.find(item => item.value === worker)?.unit || "jobs";

  const drafts = [];

  const expense =
    /spent|paid|expense|cost|bought|kharch|kharcha|खर्च|भरा|दिए|खरीदा/i.test(text);

  const income =
    /earned|earn|earning|owned|own|made|income|payout|received|got|kamaye|kamaya|kamai|kamayein|कमाए|कमाया|कमाई|कमाएंगे|कमाएगी|कमाएगा|मिले|मिला/i.test(text);

  // Waiting keywords and duration units.
  const waiting =
    /wait|waiting|waited|intezar|intazaar|rukna|ruka|ruki|ruke|wait kiya|wait kara|wait karna|इंतजार|प्रतीक्षा|वेट|वेटिंग|रुका|रुकी|रुके|रुकना|पड़ा|पड़ी|मिनट|मिनिट|minutes?|mins?\b/i.test(text);

  const incident =
    /problem|issue|complaint|incident|समस्या|शिकायत|गलत पता/i.test(text);

 // Detect completed work independently of waiting time.
// A sentence can contain deliveries AND waiting time.
const work =
  /deliveries|delivery|orders|rides|ride|trips|trip|parcels|parcel|jobs|job|डिलीवरी|ऑर्डर|राइड|पार्सल/.test(text);
  if (expense) {
    const amount = findAmount(text);

    if (!(amount > 0)) {
      return {
        error: "I found an expense, but not its amount. Please include the amount."
      };
    }

    const category = detectCategory(text);

    drafts.push({
      kind: "expense",
      title: `${category} expense`,
      amount,
      category,
      platform,
      worker,
      detail: original
    });
  }

  if (income) {
    const amount = findAmount(text);

    if (!(amount > 0)) {
      return {
        error: "I found earnings, but not the amount."
      };
    }

    drafts.push({
      kind: "income",
      title: "Recorded earnings",
      amount,
      platform,
      worker,
      detail: original
    });
  }

  // Completed work: parse each conjunction-separated phrase independently.
  // This handles platform-before-work and work-before-platform in English/Hindi.
  const workUnitPattern = String.raw`(?:deliveries|delivery|deli|rides?|orders?|trips?|parcels?|jobs?|डिलीवरीज़|डिलीवरी|डिलिवरीज़|डिलिवरी|डिली|ऑर्डर्स|ऑर्डर|राइड्स|राइड|सवारी|पार्सल|काम)`;
  const countToken = String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|ek|aik|do|dono|teen|char|chaar|paanch|panch|cheh|chhe|saat|aath|nau|das|gyarah|barah|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|ग्यारह|बारह|तेरह|चौदह|पंद्रह|सोलह|सत्रह|अठारह|उन्नीस|बीस)`;
  const countUnit = new RegExp(`(${countToken})\\s*(?:completed\\s+|complete\\s+)?(${workUnitPattern})`, 'giu');
  const platformAliases = [
    ['Zomato', /zomato|tomato|tamato|tamatar|टमाटर|टमाटो|टोमाटो|जोमैटो|जोमाटो/giu],
    ['Swiggy', /swiggy|स्विगी|स्विग्गी/giu],
    ['Rapido', /rapido|रैपिडो|रैपीडो/giu],
    ['Blinkit', /blinkit|ब्लिंकिट/giu], ['Zepto', /zepto|ज़ेप्टो|जेप्टो/giu],
    ['Amazon Flex', /amazon\s*flex|अमेज़न\s*फ्लेक्स/giu],
    ['Shadowfax', /shadowfax|शैडोफैक्स/giu],
    ['Delhivery', /delhivery|डेल्हिवरी/giu], ['Ekart', /ekart|ईकार्ट/giu],
    ['XpressBees', /xpress\s*bees|xpressbees/giu],
    ['Uber', /uber|उबर/giu], ['Ola', /ola|ओला/giu], ['Porter', /porter|पोर्टर/giu],
    ['Urban Company', /urban\s*company|अर्बन\s*कंपनी/giu]
  ];
  const findMentions = value => {
    const found = [];
    for (const [name, alias] of platformAliases) {
      // Clone each regex so lastIndex never leaks between calls.
      const regex = new RegExp(alias.source, alias.flags);
      let match;
      while ((match = regex.exec(value)) !== null) {
        found.push({ name, index: match.index, end: regex.lastIndex });
        if (!match[0].length) regex.lastIndex++;
      }
    }
    return found.sort((a, b) => a.index - b.index);
  };

  const clauses = text.split(/\band\b|और|तथा/giu).map(part => part.trim()).filter(Boolean);
  const allMentions = findMentions(text);
  let parsedWorkCount = 0;

  for (const clause of clauses) {
    const clauseMentions = findMentions(clause);
    const matches = [...clause.matchAll(countUnit)];
    for (const match of matches) {
      const count = numberWords(match[1]);
      if (!(count > 0)) continue;
      const unitWord = match[2].toLowerCase();
      const unit = /ride|राइड|सवारी/.test(unitWord) ? 'rides' :
        /delivery|deli|डिली|डिलिवरी|ऑर्डर/.test(unitWord) ? 'deliveries' :
        /trip/.test(unitWord) ? 'trips' :
        /parcel|पार्सल/.test(unitWord) ? 'parcels' : 'jobs';

      // A clause with one platform is unambiguous. If the clause has none,
      // use the only platform in the full command; never guess between several.
      let selectedPlatform;
      if (clauseMentions.length === 1) {
        selectedPlatform = clauseMentions[0].name;
      } else if (clauseMentions.length > 1) {
        const workIndex = match.index;
        selectedPlatform = [...clauseMentions].sort((a, b) => {
          const da = Math.min(Math.abs(a.index - workIndex), Math.abs(a.end - workIndex));
          const db = Math.min(Math.abs(b.index - workIndex), Math.abs(b.end - workIndex));
          return da - db;
        })[0].name;
      } else if (allMentions.length === 1) {
        selectedPlatform = allMentions[0].name;
      } else if (allMentions.length === 0) {
        selectedPlatform = platform;
      } else {
        selectedPlatform = null;
      }

      if (!selectedPlatform) {
        return { error: 'I found multiple platforms but could not safely match this work entry. Please split the update into one platform per phrase.' };
      }

      const selectedWorker = ['Rapido', 'Uber', 'Ola'].includes(selectedPlatform)
        ? 'bike_taxi'
        : ['Zomato', 'Swiggy', 'Blinkit', 'Zepto'].includes(selectedPlatform)
          ? 'delivery' : worker;
      const selectedUnit = unit === 'jobs'
        ? (selectedWorker === 'bike_taxi' ? 'rides' : workerUnit)
        : unit;
      drafts.push({
        kind: 'job', title: `Completed ${selectedUnit}`,
        count, unit: selectedUnit, platform: selectedPlatform,
        worker: selectedWorker, detail: original
      });
      parsedWorkCount++;
    }
  }

  if (!parsedWorkCount && work) {
    const count = numberWords(text);
    if (count > 0) {
      drafts.push({ kind: 'job', title: `Completed ${workerUnit}`, count,
        unit: workerUnit, platform, worker, detail: original });
    }
  }

  // Waiting-time extraction.
  if (waiting) {
    const number =
      "(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|पंद्रह|पन्द्रह|बीस|ek|do|teen|char|chaar|paanch|pandrah|bees)";

    const waitPatterns = [
      new RegExp(`(?:wait|waiting|waited|intezar|intazaar|इंतजार|प्रतीक्षा|वेट)\\s+(?:for\\s+)?${number}\\s*(?:minutes?|mins?|मिनट|मिनिट)?`, "i"),

      new RegExp(`${number}\\s*(?:minutes?|mins?|मिनट|मिनिट)`, "i"),

      new RegExp(`${number}\\s*(?:minutes?|mins?|मिनट|मिनिट)\\s*(?:wait|waiting|waited|kiya|kara|करा|किया|वेट|इंतजार|इंतज़ार|रुकना|रुका|पड़ा|पड़ी)?`, "i"),

      new RegExp(`(?:रुकना|रुका|रुकी|रुके)\\s*(?:पड़ा|पड़ी|पड़ी)?\\s*${number}\\s*(?:minutes?|mins?|मिनट|मिनिट)`, "i"),

      new RegExp(`${number}\\s*(?:minutes?|mins?|मिनट|मिनिट)\\s*(?:तक)?\\s*(?:रुकना|रुका|रुकी|रुके|पड़ा|पड़ी|पड़ी)`, "i")
    ];

    let minutes = null;

    for (const pattern of waitPatterns) {
      minutes = findNumberNear(text, pattern);
      if (minutes !== null) break;
    }

    if (minutes === null) {
      minutes = numberWords(text);
    }

    if (minutes > 0) {
      drafts.push({
        kind: "waiting",
        title: "Waiting time recorded",
        minutes,
        platform,
        worker,
        detail: original
      });
    } else if (!drafts.length) {
      return {
        error: "Please include the waiting duration. Example: Maine 20 minute wait kiya."
      };
    }
  }

  if (incident) {
    drafts.push({
      kind: "incident",
      title: "Work incident recorded",
      platform,
      worker,
      detail: original
    });
  }

  if (!drafts.length) {
    return {
      error: "I couldn't identify that update. Try recording earnings, expenses, completed work, waiting time or an incident."
    };
  }

  return { drafts };
}

function isToday(value) {
  const date = new Date(value);
  const now = new Date();
  return date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
}

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function downloadCsv(records) {
  const columns = ["Date", "Type", "Title", "Amount", "Count", "Unit", "Minutes", "Platform", "Worker", "Category", "Notes"];
  const rows = records.map(item => [
    item.createdAt || "", item.kind || "", item.title || "",
    item.amount ?? "", item.count ?? "", item.unit || "",
    item.minutes ?? "", item.platform || "", item.worker || "",
    item.category || "", item.detail || ""
  ]);
  const csv = [columns, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `riderledger-records-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function App() {
  const [entries, setEntries] = useState(readEntries);
  const [command, setCommand] = useState("");
  const [pending, setPending] = useState([]);
  const [message, setMessage] = useState("Your workday assistant is ready.");
  const [copyFeedback, setCopyFeedback] = useState("");
  const [language, setLanguage] = useState("en-IN");
  const [worker, setWorker] = useState("delivery");
  const [platform, setPlatform] = useState("Swiggy");
  const [listening, setListening] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [incidentText, setIncidentText] = useState("");
  const [incidentType, setIncidentType] = useState("Payment or payout issue");
  const recognition = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(entries));
    } catch (error) {
      console.error("Could not save records:", error);
      setMessage("Browser storage is unavailable.");
    }
  }, [entries]);

  const totals = useMemo(() => ({
    income: entries
      .filter(item => item.kind === "income")
      .reduce((sum, item) => sum + Number(item.amount || 0), 0),

    expense: entries
      .filter(item => item.kind === "expense")
      .reduce((sum, item) => sum + Number(item.amount || 0), 0),

    jobs: entries
      .filter(item => item.kind === "job")
      .reduce((sum, item) => sum + Number(item.count || 0), 0),

    waiting: entries
      .filter(item => item.kind === "waiting")
      .reduce((sum, item) => sum + Number(item.minutes || 0), 0)
  }), [entries]);

  const todayEntries = useMemo(
    () => entries.filter(item => isToday(item.createdAt)),
    [entries]
  );

  const todayMetrics = useMemo(() => {
    const income = todayEntries.filter(item => item.kind === "income")
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expenses = todayEntries.filter(item => item.kind === "expense")
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const jobs = todayEntries.filter(item => item.kind === "job")
      .reduce((sum, item) => sum + Number(item.count || 0), 0);
    const waiting = todayEntries.filter(item => item.kind === "waiting")
      .reduce((sum, item) => sum + Number(item.minutes || 0), 0);
    const net = income - expenses;
    return {
      income, expenses, jobs, waiting, net,
      averagePerJob: jobs > 0 ? income / jobs : 0,
      expenseShare: income > 0 ? (expenses / income) * 100 : 0
    };
  }, [todayEntries]);

  const platformComparison = useMemo(() => {
    const grouped = {};
    todayEntries.filter(item => item.kind === "income").forEach(item => {
      const name = item.platform || "Other / Independent";
      grouped[name] = (grouped[name] || 0) + Number(item.amount || 0);
    });
    return Object.entries(grouped).sort((a, b) => b[1] - a[1]);
  }, [todayEntries]);

  const endOfDayText = useMemo(() => {
    return [
      "RiderLedger — Daily work summary",
      new Date().toLocaleDateString("en-IN", { dateStyle: "long" }),
      `Recorded earnings: ${cash(todayMetrics.income)}`,
      `Recorded expenses: ${cash(todayMetrics.expenses)}`,
      `Estimated net: ${cash(todayMetrics.net)}`,
      `Completed work: ${todayMetrics.jobs}`,
      `Waiting time: ${todayMetrics.waiting} minutes`,
      `Records today: ${todayEntries.length}`,
      "",
      "This summary includes only entries saved in RiderLedger. It is not a verified platform payout statement."
    ].join("\n");
  }, [todayMetrics, todayEntries.length]);

  async function copyEndOfDaySummary() {
    // Use the modern Clipboard API first, then fall back to the legacy
    // selection-based copy method for browsers that block clipboard access.
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(endOfDayText);
        setCopyFeedback("Daily summary copied.");
        return;
      }
    } catch (error) {
      // Continue to the fallback below.
    }

    let copyField;
    try {
      copyField = document.createElement("textarea");
      copyField.value = endOfDayText;
      copyField.setAttribute("readonly", "");
      copyField.style.position = "fixed";
      copyField.style.left = "-9999px";
      copyField.style.top = "0";
      document.body.appendChild(copyField);
      copyField.focus();
      copyField.select();
      copyField.setSelectionRange(0, copyField.value.length);
      const copied = document.execCommand("copy");
      if (copied) {
        setCopyFeedback("Daily summary copied.");
      } else {
        setCopyFeedback("Copy failed. Please select the summary text and copy it manually.");
      }
    } catch (error) {
      setCopyFeedback("Copy failed. Please select the summary text and copy it manually.");
    } finally {
      if (copyField?.parentNode) copyField.parentNode.removeChild(copyField);
    }
  }

  function saveIncidentReport() {
    const description = incidentText.trim();
    if (!description) {
      setMessage("Add a short description before saving the issue.");
      return;
    }
    const report = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      kind: "incident",
      title: incidentType,
      platform,
      worker,
      detail: description,
      createdAt: new Date().toISOString(),
      status: "Draft — not submitted to platform"
    };
    setEntries(current => [report, ...current]);
    setIncidentText("");
    setMessage("Issue saved in your RiderLedger records. It has not been sent to the platform.");
  }

  function analyse(value) {
    const result = parseCommand(value, { worker, platform });

    if (result.error) {
      setPending([]);
      setMessage(result.error);
      return;
    }

    setPending(result.drafts);
    setMessage("Review your records before saving.");
  }

  function confirmRecords() {
    const now = new Date().toISOString();

    const newEntries = pending.map(item => ({
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      createdAt: now
    }));

    setEntries(current => [...newEntries, ...current]);
    setPending([]);
    setCommand("");
    setMessage(`${newEntries.length} record(s) saved successfully.`);
  }

  function listen() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessage("Voice recognition is not supported here. Please type your update.");
      return;
    }

    if (listening) {
      recognition.current?.stop();
      return;
    }

    const recogniser = new SpeechRecognition();

    recogniser.lang = language;
    recogniser.interimResults = false;
    // Ask the browser for alternatives; use its highest-confidence transcript.
    recogniser.maxAlternatives = 3;

    recognition.current = recogniser;

    recogniser.onstart = () => {
      setListening(true);
      setPending([]);
      setMessage("Listening... Speak only when safely parked.");
    };

    recogniser.onresult = event => {
      const transcript = event.results[0][0].transcript;
      setCommand(transcript);
      analyse(transcript);
    };

    recogniser.onerror = event => {
      setListening(false);
      setMessage(`Voice input error: ${event.error}. You can type instead.`);
    };

    recogniser.onend = () => {
      setListening(false);
    };

    try {
      recogniser.start();
    } catch (error) {
      setListening(false);
      setMessage("Could not start voice recognition. Please try again.");
    }
  }

  function startEdit(entry) {
    setEditing(entry.id);
    setForm({
      title: entry.title || "",
      amount: entry.amount ?? "",
      count: entry.count ?? "",
      minutes: entry.minutes ?? "",
      category: entry.category || "Other",
      platform: entry.platform || "Other / Independent",
      detail: entry.detail || ""
    });
  }

  function saveEdit() {
    setEntries(current => current.map(entry => {
      if (entry.id !== editing) return entry;

      return {
        ...entry,
        ...form,
        amount: form.amount === "" ? undefined : Number(form.amount),
        count: form.count === "" ? undefined : Number(form.count),
        minutes: form.minutes === "" ? undefined : Number(form.minutes)
      };
    }));

    setEditing(null);
    setMessage("Record updated successfully.");
  }

  function deleteEntry(id) {
    if (window.confirm("Delete this record?")) {
      setEntries(current => current.filter(item => item.id !== id));
      setMessage("Record deleted.");
    }
  }

  function recordLabel(item) {
    return {
      income: "Income",
      expense: "Expense",
      job: "Completed work",
      waiting: "Waiting time",
      incident: "Incident"
    }[item.kind] || "Record";
  }

  function recordValue(item) {
    if (item.kind === "income") return `+${cash(item.amount)}`;
    if (item.kind === "expense") return `−${cash(item.amount)}`;
    if (item.kind === "job") return `${item.count} ${item.unit}`;
    if (item.kind === "waiting") return `${item.minutes} minutes`;
    return "Saved";
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <strong>RiderLedger</strong>
            <span>YOUR WORKDAY, ORGANISED</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav>
          <a href="#overview" className="nav-link active">▦ <span>Overview</span></a>
          <a href="#voice" className="nav-link">◉ <span>Voice assistant</span></a>
          <a href="#activity" className="nav-link">↗ <span>Work records</span></a>
          <a href="#summary" className="nav-link">▤ <span>Daily summary</span></a>
          <a href="#insights" className="nav-link">◫ <span>Insights & exports</span></a>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-avatar">R</div>
          <div>
            <strong>Worker account</strong>
            <span>Local demo profile</span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="eyebrow">YOUR PERSONAL WORKSPACE</span>
            <h1>Good day.</h1>
            <p>Your workday, organised in one place.</p>
          </div>
          <div className="demo-tag"><span /> Prototype · Local records</div>
        </header>

        <section className="welcome-card">
          <div>
            <span className="welcome-label">YOUR WORKDAY. YOUR RECORDS. YOUR VOICE.</span>
            <h2>Your workday,<br />in your words.</h2>
            <p>
              Keep a simple record of earnings, expenses, completed work
              and waiting time across your gig-work day.
            </p>
            <a href="#voice" className="welcome-button">
              Try voice assistant <span>→</span>
            </a>
          </div>

          <div className="welcome-art">
            <div className="sound-ring ring-one" />
            <div className="sound-ring ring-two" />
            <div className="mic-icon">🎙</div>
          </div>
        </section>

        <section className="stats-grid" id="overview">
          <div className="stat-card">
            <span className="stat-title">RECORDED EARNINGS</span>
            <strong>{cash(totals.income)}</strong>
            <span className="stat-foot">Income entries saved</span>
          </div>

          <div className="stat-card">
            <span className="stat-title">RECORDED EXPENSES</span>
            <strong>{cash(totals.expense)}</strong>
            <span className="stat-foot">Expense entries saved</span>
          </div>

          <div className="stat-card highlight-stat">
            <span className="stat-title">ESTIMATED NET</span>
            <strong>{cash(totals.income - totals.expense)}</strong>
            <span className="stat-foot">Recorded income minus expenses</span>
          </div>
        </section>

        <section className="stats-grid secondary-stats">
          <div className="stat-card">
            <span className="stat-title">COMPLETED WORK</span>
            <strong>{totals.jobs}</strong>
            <span className="stat-foot">Deliveries, rides, parcels or jobs</span>
          </div>

          <div className="stat-card">
            <span className="stat-title">WAITING TIME</span>
            <strong>{totals.waiting} min</strong>
            <span className="stat-foot">Total waiting time recorded</span>
          </div>

          <div className="stat-card">
            <span className="stat-title">WORK RECORDS</span>
            <strong>{entries.length}</strong>
            <span className="stat-foot">Saved in this browser</span>
          </div>
        </section>


        <section className="feature-grid" id="insights" aria-label="Daily intelligence">
          <div className="panel feature-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">TODAY'S PERFORMANCE</span>
                <h3>Daily intelligence</h3>
              </div>
              <span className="date-label">TODAY</span>
            </div>
            <div className="insight-metrics">
              <div><span>Net recorded</span><strong>{cash(todayMetrics.net)}</strong></div>
              <div><span>Average earnings / job</span><strong>{todayMetrics.jobs ? cash(todayMetrics.averagePerJob) : "—"}</strong></div>
              <div><span>Expenses as % of earnings</span><strong>{todayMetrics.income ? `${todayMetrics.expenseShare.toFixed(1)}%` : "—"}</strong></div>
            </div>
            <p className="feature-note">
              Insights are calculated from today's entries only. Averages are estimates, not guaranteed take-home pay.
            </p>
          </div>

          <div className="panel feature-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">PLATFORM BREAKDOWN</span>
                <h3>Payout comparison</h3>
              </div>
              <span className="date-label">TODAY</span>
            </div>
            {platformComparison.length ? (
              <div className="platform-breakdown">
                {platformComparison.map(([name, amount]) => {
                  const maximum = Math.max(...platformComparison.map(([, value]) => value), 1);
                  return (
                    <div className="platform-row" key={name}>
                      <div className="platform-row-label"><span>{name}</span><strong>{cash(amount)}</strong></div>
                      <div className="bar-track"><div className="bar-fill" style={{ width: `${(amount / maximum) * 100}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty-state">Save income against different platform labels to compare them here.</p>
            )}
            <p className="feature-note">This compares earnings you manually record. It does not fetch or verify platform payouts.</p>
          </div>
        </section>

        <section className="feature-grid">
          <div className="panel feature-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">END-OF-DAY REPORT</span>
                <h3>Your daily wrap-up</h3>
              </div>
              <span className="date-label">{todayEntries.length} TODAY</span>
            </div>
            <pre className="summary-preview">{endOfDayText}</pre>
            <div className="review-actions">
              <button type="button" className="confirm-button" onClick={copyEndOfDaySummary}>Copy summary</button>
              <button type="button" className="cancel-button" onClick={() => downloadCsv(todayEntries)}>Export today's CSV</button>
            </div>
            <p className="feature-note" role="status" aria-live="polite">{copyFeedback}</p>
          </div>

          <div className="panel feature-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">WORKER SUPPORT</span>
                <h3>Issue & grievance log</h3>
              </div>
              <span className="live-tag">PRIVATE DRAFT</span>
            </div>
            <p className="panel-description">Document a payment, safety, customer, order or app issue so you have a record to refer to when contacting the platform.</p>
            <label className="field-label" htmlFor="incident-type">Issue type</label>
            <select id="incident-type" className="language-select" value={incidentType} onChange={event => setIncidentType(event.target.value)}>
              <option>Payment or payout issue</option>
              <option>Customer or delivery issue</option>
              <option>App or technical issue</option>
              <option>Safety concern</option>
              <option>Account or access issue</option>
              <option>Other work issue</option>
            </select>
            <label className="field-label" htmlFor="incident-description">What happened?</label>
            <textarea id="incident-description" className="incident-input" value={incidentText} onChange={event => setIncidentText(event.target.value)} placeholder="Add date, order reference if appropriate, what happened and what follow-up you need." rows="4" />
            <button type="button" className="confirm-button" onClick={saveIncidentReport}>Save issue record</button>
            <p className="feature-note">This creates a private local note only. RiderLedger does not contact a platform or submit a grievance.</p>
          </div>
        </section>

        <section className="panel export-panel">
          <div>
            <span className="eyebrow">YOUR DATA, YOUR CONTROL</span>
            <h3>Export your records</h3>
            <p className="panel-description">Download your saved entries as a spreadsheet-friendly CSV file for your own review.</p>
          </div>
          <button type="button" className="confirm-button" onClick={() => downloadCsv(entries)}>Download all records (CSV)</button>
        </section>

        <section className="content-grid">
          <div className="panel voice-panel" id="voice">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">VOICE-FIRST WORKSPACE</span>
                <h3>Talk to RiderLedger</h3>
              </div>
              <span className="live-tag">VOICE</span>
            </div>

            <p className="panel-description">
              Choose your work type and platform. Speak or type a natural
              update, then review it before saving.
            </p>

            <label className="field-label" htmlFor="worker">Your kind of work</label>
            <select
              id="worker"
              className="language-select"
              value={worker}
              onChange={event => setWorker(event.target.value)}
            >
              {WORKERS.map(item => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>

            <label className="field-label" htmlFor="platform">Platform</label>
            <select
              id="platform"
              className="language-select"
              value={platform}
              onChange={event => setPlatform(event.target.value)}
            >
              {PLATFORMS.map(item => (
                <option key={item}>{item}</option>
              ))}
            </select>

            <label className="field-label" htmlFor="language">Language</label>
            <select
              id="language"
              className="language-select"
              value={language}
              onChange={event => setLanguage(event.target.value)}
            >
              <option value="en-IN">English</option>
              <option value="hi-IN">Hindi</option>
            </select>

            <button
              className={`mic-button ${listening ? "is-listening" : ""}`}
              type="button"
              onClick={listen}
            >
              <span>🎙</span>
              {listening ? "Stop listening" : "Tap to speak"}
            </button>

            <div className="voice-status" role="status" aria-live="polite">
              {message}
            </div>

            <div className="or-divider">
              <span>OR TYPE YOUR COMMAND</span>
            </div>

            <form
              className="command-form"
              onSubmit={event => {
                event.preventDefault();
                analyse(command);
              }}
            >
              <input
                value={command}
                onChange={event => setCommand(event.target.value)}
                placeholder="e.g. Petrol ke liye 150 rupaye kharch kiye"
                aria-label="Type a work update"
              />
              <button type="submit">Review</button>
            </form>

            <div className="examples">
              <span>TRY THESE</span>
              <p>I earned 800 rupees today.</p>
              <p>आज मैंने 800 रुपये कमाए।</p>
              <p>Petrol ke liye 150 rupaye kharch kiye.</p>
              <p>I completed 3 rides and earned 700 rupees.</p>
              <p>मैंने बीस मिनट wait किया।</p>
            </div>
          </div>

          <div className="panel summary-panel" id="summary">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">AT A GLANCE</span>
                <h3>Workday summary</h3>
              </div>
              <span className="date-label">ALL SAVED</span>
            </div>

            <div className="summary-row">
              <span>Recorded income</span>
              <strong>{cash(totals.income)}</strong>
            </div>

            <div className="summary-row">
              <span>Recorded expenses</span>
              <strong>{cash(totals.expense)}</strong>
            </div>

            <div className="summary-row total-row">
              <span>Estimated net</span>
              <strong>{cash(totals.income - totals.expense)}</strong>
            </div>

            <div className="summary-row">
              <span>Completed work</span>
              <strong>{totals.jobs}</strong>
            </div>

            <div className="summary-row">
              <span>Waiting time</span>
              <strong>{totals.waiting} min</strong>
            </div>

            <div className="summary-note">
              Net is an estimate based on records entered here. Platform names
              are labels only; live platform integrations are not connected.
              Records are saved in this browser.
            </div>
          </div>
        </section>

        {pending.length > 0 && (
          <section className="panel review-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">CHECK BEFORE SAVING</span>
                <h3>Review your records</h3>
              </div>
              <span className="live-tag">NOT SAVED YET</span>
            </div>

            {pending.map((item, index) => (
              <div className="review-record" key={index}>
                <span className="review-type">
                  {recordLabel(item)} · {item.platform}
                </span>

                <strong>{item.title}</strong>

                <div className="review-value">
                  {item.amount !== undefined && cash(item.amount)}
                  {item.count !== undefined && `${item.count} ${item.unit}`}
                  {item.minutes !== undefined && `${item.minutes} minutes`}
                </div>

                {item.category && (
                  <div className="review-detail">
                    Category: {item.category}
                  </div>
                )}

                <div className="review-detail">
                  Original input: {item.detail}
                </div>
              </div>
            ))}

            <div className="review-actions">
              <button
                className="confirm-button"
                type="button"
                onClick={confirmRecords}
              >
                Confirm and save
              </button>

              <button
                className="cancel-button"
                type="button"
                onClick={() => {
                  setPending([]);
                  setMessage("Cancelled. Nothing was saved.");
                }}
              >
                Cancel
              </button>
            </div>
          </section>
        )}

        <section className="panel activity-panel" id="activity">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR PERSONAL RECORD</span>
              <h3>Recent activity</h3>
            </div>
            <span className="date-label">{entries.length} RECORDS</span>
          </div>

          <div className="activity-list">
            {entries.length === 0 ? (
              <p className="empty-state">
                No records yet. Add your first update.
              </p>
            ) : (
              entries.map(item => (
                <div className="activity-item" key={item.id}>
                  <div className={`activity-icon ${item.kind}`}>
                    {item.kind === "income" ? "↗" :
                      item.kind === "expense" ? "↘" :
                      item.kind === "job" ? "✓" :
                      item.kind === "waiting" ? "◷" : "!"}
                  </div>

                  <div className="activity-description">
                    <strong>{item.title}</strong>
                    <span>{item.detail}</span>
                    <span className="record-kind">
                      {recordLabel(item)} · {item.platform || "Independent"}
                      {item.sample ? " · Sample" : ""}
                    </span>
                    <span className="record-time">
                      {new Date(item.createdAt).toLocaleString("en-IN")}
                    </span>
                  </div>

                  <strong className={`record-value ${item.kind}`}>
                    {recordValue(item)}
                  </strong>

                  <div className="inline-actions">
                    <button type="button" onClick={() => startEdit(item)}>
                      Edit
                    </button>
                    <button type="button" onClick={() => deleteEntry(item.id)}>
                      Delete
                    </button>
                  </div>

                  {editing === item.id && (
                    <div className="edit-form">
                      <label>
                        Title
                        <input
                          value={form.title}
                          onChange={event =>
                            setForm({ ...form, title: event.target.value })
                          }
                        />
                      </label>

                      {(item.kind === "income" || item.kind === "expense") && (
                        <label>
                          Amount (₹)
                          <input
                            type="number"
                            min="0"
                            value={form.amount}
                            onChange={event =>
                              setForm({ ...form, amount: event.target.value })
                            }
                          />
                        </label>
                      )}

                      {item.kind === "job" && (
                        <label>
                          Completed count
                          <input
                            type="number"
                            min="0"
                            value={form.count}
                            onChange={event =>
                              setForm({ ...form, count: event.target.value })
                            }
                          />
                        </label>
                      )}

                      {item.kind === "waiting" && (
                        <label>
                          Minutes
                          <input
                            type="number"
                            min="0"
                            value={form.minutes}
                            onChange={event =>
                              setForm({ ...form, minutes: event.target.value })
                            }
                          />
                        </label>
                      )}

                      {item.kind === "expense" && (
                        <label>
                          Category
                          <select
                            value={form.category}
                            onChange={event =>
                              setForm({ ...form, category: event.target.value })
                            }
                          >
                            {CATEGORIES.map(category => (
                              <option key={category}>{category}</option>
                            ))}
                          </select>
                        </label>
                      )}

                      <label>
                        Platform
                        <select
                          value={form.platform}
                          onChange={event =>
                            setForm({ ...form, platform: event.target.value })
                          }
                        >
                          {PLATFORMS.map(name => (
                            <option key={name}>{name}</option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Notes
                        <input
                          value={form.detail}
                          onChange={event =>
                            setForm({ ...form, detail: event.target.value })
                          }
                        />
                      </label>

                      <div className="review-actions">
                        <button
                          type="button"
                          className="confirm-button"
                          onClick={saveEdit}
                        >
                          Save changes
                        </button>

                        <button
                          type="button"
                          className="cancel-button"
                          onClick={() => setEditing(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="record-actions">
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Restore sample records?")) {
                  setEntries(SAMPLE_RECORDS);
                }
              }}
            >
              Restore sample data
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.confirm("Delete all saved records?")) {
                  setEntries([]);
                }
              }}
            >
              Clear all records
            </button>
          </div>
        </section>

        <footer>
          RiderLedger · Your workday, organised by your voice.
          <br />
          Prototype · Local browser storage · No live platform integrations.
        </footer>
      </main>
    </div>
  );
}

export default App;

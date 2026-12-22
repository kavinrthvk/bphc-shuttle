export const DEMO_STORAGE_KEY = 'wl_transit_demo_v1'

export const ACCENT_TINTS = [
  {
    id: 'champagne',
    name: 'Champagne Gold',
    hex: '#C8A97E',
    rgb: '200, 169, 126',
    ink: '#0C0C0B',
  },
  {
    id: 'alabaster',
    name: 'Warm Alabaster',
    hex: '#F5F1E8',
    rgb: '245, 241, 232',
    ink: '#0C0C0B',
  },
  {
    id: 'bronze',
    name: 'Burnished Bronze',
    hex: '#B88662',
    rgb: '184, 134, 98',
    ink: '#0C0C0B',
  },
  {
    id: 'silver',
    name: 'Slate Silver',
    hex: '#AEB4BC',
    rgb: '174, 180, 188',
    ink: '#0C0C0B',
  },
]

export const DEFAULT_BRAND = {
  name: 'YOUR BRAND',
  tagline: 'Direct departures. Verified boarding.',
  accentId: 'champagne',
}

export function getAccentById(id) {
  return ACCENT_TINTS.find((item) => item.id === id) || ACCENT_TINTS[0]
}

/**
 * Generates a realistic, high-contrast UPI receipt image (SVG data URI)
 * so prospective clients can inspect side-by-side payment verification in /demo/admin
 * without needing external files or backend storage.
 */
export function buildSampleReceiptDataUrl({
  payerName = 'Rohan Kulkarni',
  amount = 1850,
  utr = '435619824071',
  merchantName = 'YOUR BRAND',
  timestamp = '22 Dec 2026, 08:42 PM',
  appName = 'UPI Payment',
}) {
  const formattedAmt = new Intl.NumberFormat('en-IN').format(Number(amount) || 0)
  const cleanPayer = String(payerName).replace(/[<>&'"]/g, '')
  const cleanMerchant = String(merchantName).replace(/[<>&'"]/g, '')
  const cleanUtr = String(utr).replace(/[<>&'"]/g, '')
  const cleanTime = String(timestamp).replace(/[<>&'"]/g, '')
  const cleanApp = String(appName).replace(/[<>&'"]/g, '')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="720" viewBox="0 0 540 720">
  <rect width="540" height="720" fill="#111110"/>
  <rect x="28" y="28" width="484" height="664" rx="12" fill="#191816" stroke="#2D2B27" stroke-width="1.5"/>
  <circle cx="270" cy="116" r="34" fill="#1F3A2E" stroke="#3E8E68" stroke-width="2"/>
  <path d="M256 116 L266 126 L286 105" fill="none" stroke="#8CE0B4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="270" y="182" text-anchor="middle" fill="#8CE0B4" font-family="ui-monospace, monospace" font-size="14" letter-spacing="2">PAYMENT SUCCESSFUL</text>
  <text x="270" y="238" text-anchor="middle" fill="#F5F1E8" font-family="system-ui, sans-serif" font-size="48" font-weight="600">₹${formattedAmt}</text>
  <text x="270" y="270" text-anchor="middle" fill="#A09A8F" font-family="system-ui, sans-serif" font-size="15">Paid to ${cleanMerchant}</text>
  <line x1="60" y1="308" x2="480" y2="308" stroke="#2D2B27" stroke-width="1"/>
  <text x="64" y="352" fill="#8A8479" font-family="ui-monospace, monospace" font-size="12" letter-spacing="1.2">UPI TRANSACTION ID / UTR</text>
  <text x="64" y="380" fill="#F5F1E8" font-family="ui-monospace, monospace" font-size="20" font-weight="600">${cleanUtr}</text>
  <text x="64" y="432" fill="#8A8479" font-family="ui-monospace, monospace" font-size="12" letter-spacing="1.2">FROM</text>
  <text x="64" y="458" fill="#F5F1E8" font-family="system-ui, sans-serif" font-size="17">${cleanPayer}</text>
  <text x="64" y="508" fill="#8A8479" font-family="ui-monospace, monospace" font-size="12" letter-spacing="1.2">TO ACCOUNT</text>
  <text x="64" y="534" fill="#F5F1E8" font-family="ui-monospace, monospace" font-size="15">bookings@direct.upi</text>
  <text x="64" y="584" fill="#8A8479" font-family="ui-monospace, monospace" font-size="12" letter-spacing="1.2">DATE &amp; CHANNEL</text>
  <text x="64" y="610" fill="#D4CEC2" font-family="system-ui, sans-serif" font-size="15">${cleanTime} · ${cleanApp}</text>
  <rect x="60" y="642" width="420" height="28" rx="4" fill="#131311" stroke="#292723" stroke-width="1"/>
  <text x="270" y="660" text-anchor="middle" fill="#8A8479" font-family="ui-monospace, monospace" font-size="11" letter-spacing="1">VERIFIED BANK SETTLEMENT RECEIPT</text>
</svg>`

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export const DEMO_PRESETS = {
  treks: {
    id: 'treks',
    label: 'Weekend Treks',
    shortLabel: 'Treks',
    categoryMeta: 'Weekend Departures · Overnight Coaches',
    headlineTop: 'Direct routes,',
    headlineItalic: 'without the friction.',
    subcopy:
      'Scheduled overnight coaches from Hyderabad to the Western Ghats. Live seat inventory, direct UPI booking, and embossed QR passes at departure.',
    paymentRequired: true,
    pricingLabel: 'Direct UPI · Screenshot Proof',
    upiHandle: 'treks@yourbrand.upi',
    heroRoute: {
      originCode: 'HYD',
      originLabel: 'Hyderabad · 17.38° N',
      destinationCode: 'GOKARNA',
      destinationLabel: 'Gokarna Coast · 14.54° N',
      distanceLabel: '642 km · 10h 30m',
      elevationLabel: 'Coastal Ghat Corridor',
      terrainSeed: 11,
      terrainAmp: 1.5,
      startPos: [0.35, 2.25],
      endPos: [4.9, -1.65],
    },
    trips: [
      {
        id: 'trk-gokarna',
        originCode: 'HYD',
        destinationCode: 'GOKARNA',
        routeTitle: 'HYD → GOKARNA',
        corridor: 'NH 44 · NH 167 · Ankola Highway',
        departureDate: 'Fri, 26 Dec',
        departureTime: '09:30 PM',
        arrivalTime: '08:00 AM',
        duration: '10h 30m',
        vehicle: '24-Seater Volvo AC Sleeper',
        capacity: 24,
        price: 1850,
        pickupPoints: ['Gachibowli Circle', 'Miyapur Metro', 'Patancheru ORR'],
        boardingGate: 'Bay 02 · Gachibowli',
      },
      {
        id: 'trk-kudremukh',
        originCode: 'HYD',
        destinationCode: 'KUDREMUKH',
        routeTitle: 'HYD → KUDREMUKH',
        corridor: 'Kalasa Ridge Approach',
        departureDate: 'Fri, 26 Dec',
        departureTime: '08:45 PM',
        arrivalTime: '07:30 AM',
        duration: '10h 45m',
        vehicle: '20-Seater Force Urbania AC',
        capacity: 20,
        price: 2100,
        pickupPoints: ['Kondapur RTA', 'Gachibowli Circle', 'Aramghar Junction'],
        boardingGate: 'Bay 04 · Kondapur',
      },
      {
        id: 'trk-coorg',
        originCode: 'HYD',
        destinationCode: 'COORG',
        routeTitle: 'HYD → COORG',
        corridor: 'Madikeri Highland Express',
        departureDate: 'Fri, 26 Dec',
        departureTime: '10:15 PM',
        arrivalTime: '09:00 AM',
        duration: '10h 45m',
        vehicle: '26-Seater Executive 2×1 Pushback',
        capacity: 26,
        price: 1950,
        pickupPoints: ['Jubilee Hills Checkpost', 'Gachibowli ORR', 'Shamshabad'],
        boardingGate: 'Bay 01 · Jubilee Hills',
      },
    ],
    seedBookings: [
      {
        id: 'bk-trk-1',
        passCode: 'TRK-8412',
        tripId: 'trk-gokarna',
        passengerName: 'Rohan Kulkarni',
        phone: '9849012456',
        pickupPoint: 'Gachibowli Circle',
        seats: 2,
        amount: 3700,
        status: 'pending',
        boarded: false,
        utr: '435619824071',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Rohan Kulkarni',
          amount: 3700,
          utr: '435619824071',
          timestamp: '22 Dec 2026, 08:14 PM',
          appName: 'Google Pay',
        }),
        createdAt: '2026-12-22T14:44:00.000Z',
        note: '',
      },
      {
        id: 'bk-trk-2',
        passCode: 'TRK-7305',
        tripId: 'trk-gokarna',
        passengerName: 'Meera Nair',
        phone: '9912345678',
        pickupPoint: 'Miyapur Metro',
        seats: 3,
        amount: 5550,
        status: 'approved',
        boarded: true,
        utr: '435614209813',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Meera Nair',
          amount: 5550,
          utr: '435614209813',
          timestamp: '22 Dec 2026, 06:20 PM',
          appName: 'PhonePe',
        }),
        createdAt: '2026-12-22T12:50:00.000Z',
        note: 'Verified against HDFC statement',
      },
      {
        id: 'bk-trk-3',
        passCode: 'TRK-6194',
        tripId: 'trk-gokarna',
        passengerName: 'Siddharth Rao',
        phone: '9701458290',
        pickupPoint: 'Patancheru ORR',
        seats: 4,
        amount: 7400,
        status: 'approved',
        boarded: false,
        utr: '435608712340',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Siddharth Rao',
          amount: 7400,
          utr: '435608712340',
          timestamp: '22 Dec 2026, 05:05 PM',
          appName: 'Paytm UPI',
        }),
        createdAt: '2026-12-22T11:35:00.000Z',
        note: '',
      },
      {
        id: 'bk-trk-4',
        passCode: 'TRK-5908',
        tripId: 'trk-kudremukh',
        passengerName: 'Ananya Deshmukh',
        phone: '9866120934',
        pickupPoint: 'Kondapur RTA',
        seats: 2,
        amount: 4200,
        status: 'pending',
        boarded: false,
        utr: '435622190448',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Ananya Deshmukh',
          amount: 4200,
          utr: '435622190448',
          timestamp: '22 Dec 2026, 08:52 PM',
          appName: 'Google Pay',
        }),
        createdAt: '2026-12-22T15:22:00.000Z',
        note: '',
      },
      {
        id: 'bk-trk-5',
        passCode: 'TRK-4720',
        tripId: 'trk-kudremukh',
        passengerName: 'Vikramaditya Menon',
        phone: '9121884501',
        pickupPoint: 'Gachibowli Circle',
        seats: 3,
        amount: 6300,
        status: 'flagged',
        boarded: false,
        utr: '435611904312',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Vikramaditya Menon',
          amount: 6300,
          utr: '435611904312',
          timestamp: '22 Dec 2026, 04:18 PM',
          appName: 'BHIM UPI',
        }),
        createdAt: '2026-12-22T10:48:00.000Z',
        note: 'Confirm last 4 digits on callback',
      },
      {
        id: 'bk-trk-6',
        passCode: 'TRK-3811',
        tripId: 'trk-coorg',
        passengerName: 'Kavya Subramanian',
        phone: '9490337182',
        pickupPoint: 'Jubilee Hills Checkpost',
        seats: 4,
        amount: 7800,
        status: 'approved',
        boarded: false,
        utr: '435601849201',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Kavya Subramanian',
          amount: 7800,
          utr: '435601849201',
          timestamp: '22 Dec 2026, 01:40 PM',
          appName: 'Google Pay',
        }),
        createdAt: '2026-12-22T08:10:00.000Z',
        note: '',
      },
    ],
  },

  weddings: {
    id: 'weddings',
    label: 'Wedding Shuttles',
    shortLabel: 'Weddings',
    categoryMeta: 'Hospitality Dispatch · Complimentary Guest Transfers',
    headlineTop: 'Every guest arrives',
    headlineItalic: 'right on cue.',
    subcopy:
      'Private airport and ceremony transfers coordinated for your guest list. Zero-payment RSVPs, live seat counts per coach, and seamless porch check-in.',
    paymentRequired: false,
    pricingLabel: 'Complimentary · Instant Guest RSVP',
    upiHandle: '',
    heroRoute: {
      originCode: 'RGIA',
      originLabel: 'Arrivals Terminal · 17.24° N',
      destinationCode: 'VENUE',
      destinationLabel: 'Palace Courtyard · 17.33° N',
      distanceLabel: '28 km · 35 min',
      elevationLabel: 'Dedicated Guest Corridor',
      terrainSeed: 29,
      terrainAmp: 1.18,
      startPos: [0.45, 2.1],
      endPos: [4.85, -1.55],
    },
    trips: [
      {
        id: 'wed-airport',
        originCode: 'RGIA',
        destinationCode: 'VENUE',
        routeTitle: 'RGIA Airport → Venue',
        corridor: 'Direct Arrivals Hospitality Coach',
        departureDate: 'Sat, 27 Dec',
        departureTime: '11:30 AM',
        arrivalTime: '12:10 PM',
        duration: '40m',
        vehicle: '17-Seater Mercedes Sprinter Executive',
        capacity: 17,
        price: 0,
        pickupPoints: ['Arrivals Pillar 04', 'Arrivals Pillar 09', 'Airport Hotel Porch'],
        boardingGate: 'Concierge Desk · Pillar 04',
      },
      {
        id: 'wed-sangeet',
        originCode: 'HOTEL',
        destinationCode: 'SANGEET',
        routeTitle: 'Hotel → Sangeet',
        corridor: 'Evening Ceremony Loop',
        departureDate: 'Sat, 27 Dec',
        departureTime: '06:15 PM',
        arrivalTime: '06:45 PM',
        duration: '30m',
        vehicle: '22-Seater Executive AC Coach',
        capacity: 22,
        price: 0,
        pickupPoints: ['Main Porch', 'West Wing Lobby', 'Garden Courtyard'],
        boardingGate: 'Main Porch Valet',
      },
      {
        id: 'wed-return',
        originCode: 'VENUE',
        destinationCode: 'RGIA',
        routeTitle: 'Venue → RGIA Airport',
        corridor: 'Sunday Departure Transfer',
        departureDate: 'Sun, 28 Dec',
        departureTime: '01:00 PM',
        arrivalTime: '01:45 PM',
        duration: '45m',
        vehicle: '17-Seater Mercedes Sprinter Executive',
        capacity: 17,
        price: 0,
        pickupPoints: ['Courtyard Gate', 'Valet Desk'],
        boardingGate: 'North Courtyard',
      },
    ],
    seedBookings: [
      {
        id: 'bk-wed-1',
        passCode: 'GST-2104',
        tripId: 'wed-airport',
        passengerName: 'Devika & Arjun Malhotra',
        phone: '9820114509',
        pickupPoint: 'Arrivals Pillar 04',
        seats: 2,
        amount: 0,
        status: 'approved',
        boarded: true,
        utr: '',
        proofUrl: '',
        createdAt: '2026-12-22T09:10:00.000Z',
        note: 'Flight 6E 534 · Checked in at Arrivals',
      },
      {
        id: 'bk-wed-2',
        passCode: 'GST-2189',
        tripId: 'wed-airport',
        passengerName: 'Prakash Iyer Family',
        phone: '9845078123',
        pickupPoint: 'Arrivals Pillar 09',
        seats: 4,
        amount: 0,
        status: 'approved',
        boarded: false,
        utr: '',
        proofUrl: '',
        createdAt: '2026-12-22T10:25:00.000Z',
        note: '2 senior guests · front row seats',
      },
      {
        id: 'bk-wed-3',
        passCode: 'GST-2240',
        tripId: 'wed-sangeet',
        passengerName: 'Nikhil & Tara Verma',
        phone: '9811349022',
        pickupPoint: 'Main Porch',
        seats: 3,
        amount: 0,
        status: 'approved',
        boarded: false,
        utr: '',
        proofUrl: '',
        createdAt: '2026-12-22T11:15:00.000Z',
        note: '',
      },
      {
        id: 'bk-wed-4',
        passCode: 'GST-2308',
        tripId: 'wed-sangeet',
        passengerName: 'Sanya Kapoor',
        phone: '9871290456',
        pickupPoint: 'West Wing Lobby',
        seats: 2,
        amount: 0,
        status: 'approved',
        boarded: true,
        utr: '',
        proofUrl: '',
        createdAt: '2026-12-22T12:00:00.000Z',
        note: '',
      },
      {
        id: 'bk-wed-5',
        passCode: 'GST-2411',
        tripId: 'wed-return',
        passengerName: 'Raghavendra & Shreya Joshi',
        phone: '9880456712',
        pickupPoint: 'Courtyard Gate',
        seats: 2,
        amount: 0,
        status: 'approved',
        boarded: false,
        utr: '',
        proofUrl: '',
        createdAt: '2026-12-22T13:10:00.000Z',
        note: '',
      },
    ],
  },

  charters: {
    id: 'charters',
    label: 'Private Charters',
    shortLabel: 'Charters',
    categoryMeta: 'Corporate & Group Shuttles · Fixed-Slot Dispatch',
    headlineTop: 'Scheduled fleet,',
    headlineItalic: 'zero dispatch lag.',
    subcopy:
      'Dedicated AC coaches linking business parks and residential hubs to the airport and rail terminals. Transparent per-seat fares and live gate manifests.',
    paymentRequired: true,
    pricingLabel: 'Direct UPI · Instant Verification',
    upiHandle: 'charters@yourbrand.upi',
    heroRoute: {
      originCode: 'GACHIBOWLI',
      originLabel: 'Financial District · 17.44° N',
      destinationCode: 'RGIA',
      destinationLabel: 'Airport Terminal · 17.24° N',
      distanceLabel: '34 km · 45 min',
      elevationLabel: 'Outer Ring Road Express',
      terrainSeed: 47,
      terrainAmp: 1.3,
      startPos: [0.3, 2.2],
      endPos: [4.85, -1.6],
    },
    trips: [
      {
        id: 'chr-gachibowli-rgia',
        originCode: 'GACHIBOWLI',
        destinationCode: 'RGIA',
        routeTitle: 'Gachibowli → RGIA',
        corridor: 'Outer Ring Road Express',
        departureDate: 'Mon, 29 Dec',
        departureTime: '05:30 AM',
        arrivalTime: '06:15 AM',
        duration: '45m',
        vehicle: '22-Seater SML Executive AC',
        capacity: 22,
        price: 420,
        pickupPoints: ['DLF Cyber City Gate 2', 'Mindspace West', 'Financial District'],
        boardingGate: 'Gate 2 · Cyber City',
      },
      {
        id: 'chr-hitec-rgia',
        originCode: 'HITEC CITY',
        destinationCode: 'RGIA',
        routeTitle: 'HITEC City → RGIA',
        corridor: 'ORR Direct Airport Slot',
        departureDate: 'Mon, 29 Dec',
        departureTime: '07:00 AM',
        arrivalTime: '07:50 AM',
        duration: '50m',
        vehicle: '22-Seater SML Executive AC',
        capacity: 22,
        price: 420,
        pickupPoints: ['Cyber Towers', 'Raidurg Metro', 'Waverock SEZ'],
        boardingGate: 'Bay A · Raidurg',
      },
      {
        id: 'chr-fin-sec',
        originCode: 'FIN. DIST.',
        destinationCode: 'SECUNDERABAD',
        routeTitle: 'Financial District → Secunderabad',
        corridor: 'Evening Rail Connector',
        departureDate: 'Mon, 29 Dec',
        departureTime: '06:30 PM',
        arrivalTime: '07:45 PM',
        duration: '1h 15m',
        vehicle: '16-Seater Force Urbania AC',
        capacity: 16,
        price: 340,
        pickupPoints: ['Q-City Main Gate', 'Nanakramguda Circle', 'Khajaguda'],
        boardingGate: 'North Gate · Q-City',
      },
    ],
    seedBookings: [
      {
        id: 'bk-chr-1',
        passCode: 'CHR-9021',
        tripId: 'chr-gachibowli-rgia',
        passengerName: 'Karthik Reddy',
        phone: '9848123094',
        pickupPoint: 'DLF Cyber City Gate 2',
        seats: 2,
        amount: 840,
        status: 'pending',
        boarded: false,
        utr: '435630112984',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Karthik Reddy',
          amount: 840,
          utr: '435630112984',
          timestamp: '22 Dec 2026, 09:02 PM',
          appName: 'PhonePe',
        }),
        createdAt: '2026-12-22T15:32:00.000Z',
        note: '',
      },
      {
        id: 'bk-chr-2',
        passCode: 'CHR-8840',
        tripId: 'chr-gachibowli-rgia',
        passengerName: 'Shruti Agarwal',
        phone: '9652198340',
        pickupPoint: 'Mindspace West',
        seats: 1,
        amount: 420,
        status: 'approved',
        boarded: true,
        utr: '435617840219',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Shruti Agarwal',
          amount: 420,
          utr: '435617840219',
          timestamp: '22 Dec 2026, 07:15 PM',
          appName: 'Google Pay',
        }),
        createdAt: '2026-12-22T13:45:00.000Z',
        note: '',
      },
      {
        id: 'bk-chr-3',
        passCode: 'CHR-8517',
        tripId: 'chr-hitec-rgia',
        passengerName: 'Aditya Chakraborty',
        phone: '9000441289',
        pickupPoint: 'Raidurg Metro',
        seats: 3,
        amount: 1260,
        status: 'approved',
        boarded: false,
        utr: '435609124876',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Aditya Chakraborty',
          amount: 1260,
          utr: '435609124876',
          timestamp: '22 Dec 2026, 04:40 PM',
          appName: 'Google Pay',
        }),
        createdAt: '2026-12-22T11:10:00.000Z',
        note: 'Team travel · 3 seats together',
      },
      {
        id: 'bk-chr-4',
        passCode: 'CHR-8192',
        tripId: 'chr-fin-sec',
        passengerName: 'Neha Krishnan',
        phone: '9989712304',
        pickupPoint: 'Q-City Main Gate',
        seats: 2,
        amount: 680,
        status: 'approved',
        boarded: false,
        utr: '435604556129',
        proofUrl: buildSampleReceiptDataUrl({
          payerName: 'Neha Krishnan',
          amount: 680,
          utr: '435604556129',
          timestamp: '22 Dec 2026, 02:20 PM',
          appName: 'Paytm UPI',
        }),
        createdAt: '2026-12-22T08:50:00.000Z',
        note: '',
      },
    ],
  },
}

export const PRESET_ORDER = ['treks', 'weddings', 'charters']

export function createInitialDemoState() {
  const bookingsByPreset = {}
  for (const id of PRESET_ORDER) {
    bookingsByPreset[id] = DEMO_PRESETS[id].seedBookings.map((b) => ({ ...b }))
  }
  return {
    version: 1,
    brand: { ...DEFAULT_BRAND },
    activePresetId: 'treks',
    bookingsByPreset,
    myPassIdsByPreset: {
      treks: [],
      weddings: [],
      charters: [],
    },
  }
}

export function formatINR(amount) {
  const num = Number(amount) || 0
  if (num === 0) return 'Complimentary'
  return `₹${new Intl.NumberFormat('en-IN').format(num)}`
}

export function generatePassCode(presetId) {
  const prefix = presetId === 'weddings' ? 'GST' : presetId === 'charters' ? 'CHR' : 'TRK'
  const num = Math.floor(1000 + Math.random() * 9000)
  return `${prefix}-${num}`
}

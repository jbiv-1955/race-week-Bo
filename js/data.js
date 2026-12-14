// Built-in event content. Sources: the event flyer, the TheFOAT ticket page and the
// published schedule. Once the Google Sheet is connected, the Info, Schedule, Updates,
// Sponsors and Parking tabs in the sheet replace these defaults.
window.RACE_DEFAULTS = {
  Info: {
    name: "The 2027 New Year's Resolution Race",
    dates: "Dec 27, 2026 – Jan 2, 2027",
    venue: "Bradenton Motorsports Park",
    address: "21000 SR 64, Bradenton, FL 34212",
    phone: "941-748-1320",
    email: "info@bradentonmotorsports.com",
    website: "https://www.racebmp.com",
    tickets: "https://tickets.thefoat.com/BradentonMotorsportsPark/The+2027+New+Year%27s+Resolution+Race/tickets/id-EhqLLh32bYwy/",
    facebook: "https://www.facebook.com/2027NewYearResolutionRace",
    start: "2026-12-27",
    end: "2027-01-03",
    alert: ""
  },
  Schedule: [
    { id: "s01", date: "2026-12-26", time: "All day", title: "Staging begins", details: "Spectator Lot 1", sort: 1 },
    { id: "s02", date: "2026-12-27", time: "12 PM – 4 PM", title: "Racer parking", details: "", sort: 1 },
    { id: "s03", date: "2026-12-27", time: "4 PM", title: "Gate secured", details: "", sort: 2 },
    { id: "s04", date: "2026-12-28", time: "8 AM", title: "Racer parking starts", details: "", sort: 1 },
    { id: "s05", date: "2026-12-28", time: "12 PM – 6 PM", title: "Test and tune", details: "", sort: 2 },
    { id: "s06", date: "2026-12-28", time: "7 PM", title: "Gates secured", details: "", sort: 3 },
    { id: "s07", date: "2026-12-29", time: "Morning", title: "Time run", details: "1 per entry for the event", sort: 1 },
    { id: "s08", date: "2026-12-29", time: "", title: "128-car trailer shootout time run", details: "All run at the end of the time run session", sort: 2 },
    { id: "s09", date: "2026-12-29", time: "", title: "32-car Junior Dragster shootout time run", details: "", sort: 3 },
    { id: "s10", date: "2026-12-29", time: "", title: "128-car trailer shootout race", details: "Buy-back into the 2nd round only of the trailer race", sort: 4 },
    { id: "s11", date: "2026-12-29", time: "", title: "Junior Dragster shootout, 1st round", details: "After the 2nd round of the trailer race", sort: 5 },
    { id: "s12", date: "2026-12-29", time: "8 PM", title: "Gates closed", details: "", sort: 6 },
    { id: "s13", date: "2026-12-30", time: "8 AM", title: "New entry time run", details: "", sort: 1 },
    { id: "s14", date: "2026-12-30", time: "After time runs", title: "$50K Round 1", details: "", sort: 2 },
    { id: "s15", date: "2026-12-30", time: "8 PM", title: "Gates secured", details: "", sort: 3 },
    { id: "s16", date: "2026-12-31", time: "8 AM", title: "New entry time run", details: "", sort: 1 },
    { id: "s17", date: "2026-12-31", time: "After time runs", title: "$50K Round 1", details: "", sort: 2 },
    { id: "s18", date: "2026-12-31", time: "6 PM", title: "New Year's Eve dinner", details: "New Year's Eve party and food from The Yard House", sort: 3 },
    { id: "s19", date: "2026-12-31", time: "8 PM", title: "Gates secured", details: "", sort: 4 },
    { id: "s20", date: "2027-01-01", time: "8 AM", title: "New entry time run", details: "", sort: 1 },
    { id: "s21", date: "2027-01-01", time: "After time runs", title: "$50K Round 1", details: "", sort: 2 },
    { id: "s22", date: "2027-01-01", time: "8 PM", title: "Gates secured", details: "", sort: 3 },
    { id: "s23", date: "2027-01-02", time: "8 AM", title: "New entry time run", details: "", sort: 1 },
    { id: "s24", date: "2027-01-02", time: "After time runs", title: "$50K Round 1", details: "", sort: 2 },
    { id: "s25", date: "2027-01-02", time: "8 PM", title: "Gates secured", details: "", sort: 3 },
    { id: "s26", date: "2027-01-03", time: "12 PM", title: "Facility secured", details: "All rigs must leave the property before 12 PM", sort: 1 }
  ],
  Updates: [],
  Sponsors: [
    { id: "p1", name: "Bradenton Motorsports Park", role: "Host track", link: "https://www.racebmp.com", logo: "", tier: "1" },
    { id: "p2", name: "Right Trailers Inc.", role: "Tuesday Trailer Race", link: "", logo: "", tier: "1" },
    { id: "p3", name: "The Yard House", role: "New Year's Eve party and food", link: "", logo: "", tier: "2" },
    { id: "p4", name: "Motormania TV", role: "Live coverage all weekend", link: "", logo: "", tier: "2" }
  ],
  Parking: [
    { id: "G-24", name: "", group: "", note: "Marked X on the original parking map", status: "blocked", updated: "" }
  ]
};

// Fixed race details shown on the Home page (edit here if they change).
window.RACE_DETAILS = {
  fifty: [
    { day: "Wednesday, Dec 30" }, { day: "Thursday, Dec 31" },
    { day: "Friday, Jan 1" }, { day: "Saturday, Jan 2" }
  ],
  fiftyPay: [["Winner", "$50,000"], ["Runner-up", "$10,000"], ["Semis", "$5,000"]],
  entries: [
    { title: "$50K entries", rows: [["All four $50Ks", "$1,299"], ["Single day entry", "$400"], ["Re-entry round", "$250"], ["Car count", "Capped at 365"]],
      note: "$250 round money starts with round 3 winners." },
    { title: "No Box", rows: [["Entries", "32"], ["Winner", "$2,000"]],
      note: "Continues into the main event. No doubles in No Box." },
    { title: "Tuesday Trailer Race", rows: [["Pre-entry", "$250"], ["Winner", "Trailer"], ["Runner-up", "$10,000"], ["Semis", "$3,000"], ["Quarters", "$1,500"]],
      note: "128-car shootout presented by Right Trailers. Buy-back into the 2nd round only." },
    { title: "Junior Dragster shootout", rows: [["Pre-entry", "$50 (sold out)"], ["Winner", "$5,000"], ["Runner-up", "$1,000"], ["Semis", "$500"], ["Quarters", "$250"]],
      note: "32-car shootout." },
    { title: "Online pre-entry", rows: [["$50K's Box", "$299"], ["$50K's No Box", "$299"]],
      note: "Pre-entry secures your spot to buy a tech card on arrival. Pre-entry sales are final, no refunds.", tickets: true }
  ],
  rules: [
    "Schedule subject to change without notice.",
    "By entering the facility, all spectators and participants agree not to livestream or upload video from the venue during the event.",
    "Drones are strictly prohibited unless authorized by Bradenton Motorsports Park.",
    "Violators will be asked to leave without a refund.",
    "All rigs must leave the property before 12 PM on Sunday, Jan 3.",
    "Motormania TV coverage will be live all weekend."
  ]
};

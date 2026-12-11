// AFD referral prototype settings. Change these in one place.
window.AFD_CONFIG = {
  // Where form submissions go. Leave "" for DEMO MODE (nothing is sent anywhere).
  // Production: paste a Power Automate "When an HTTP request is received" URL here.
  // The flow adds one row to the Excel tracker (see design doc, section 4).
  SUBMIT_URL: "",
  RECRUITING_EMAIL: "recruiting@afd-web.com",
  PHONE_DISPLAY: "(281) 651-5462",
  PHONE_TEL: "+12816515462",
  // Referral bonus stays a placeholder until Steve Lyons or Alana approve an amount.
  BONUS_TEXT: "$[AMOUNT PENDING APPROVAL]",
  // Referral links point at the landing page of whatever site hosts this folder.
  LANDING_PATH: "index.html",
  REF_DAYS: 30
};

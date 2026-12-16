import { describe, it, expect } from "vitest";
import {
  addDays,
  clashesWith,
  daysBetween,
  formatBusyRange,
  formatEnquiryDates,
  rangeForEnquiry,
  validateEnquiry,
} from "@/lib/listingEnquiries";
import {
  EMPTY_DRAFT,
  formatListingPrice,
  isStayCategory,
  offerIsLive,
  splitInclusions,
  toListingRow,
  validateListing,
} from "@/lib/companyListings";

const today = "2027-01-10";
const busy = [{ starts_on: "2027-01-20", ends_on: "2027-01-22" }]; // nights of the 20th, 21st and 22nd

describe("enquiry dates", () => {
  it("adds and counts days across months", () => {
    expect(addDays("2027-01-31", 1)).toBe("2027-02-01");
    expect(daysBetween("2027-01-30", "2027-02-02")).toBe(3);
  });

  it("lets a stay check out on the first full night", () => {
    expect(clashesWith(busy, "2027-01-18", "2027-01-20")).toBeNull();
  });

  it("lets a stay check in the morning after the last full night", () => {
    expect(clashesWith(busy, "2027-01-23", "2027-01-25")).toBeNull();
  });

  it("finds a clash when a stay needs a full night", () => {
    expect(clashesWith(busy, "2027-01-19", "2027-01-21")).not.toBeNull();
    expect(clashesWith(busy, "2027-01-22", "2027-01-24")).not.toBeNull();
  });

  it("checks a single day for tours", () => {
    expect(clashesWith(busy, "2027-01-21")).not.toBeNull();
    expect(clashesWith(busy, "2027-01-23")).toBeNull();
  });

  it("turns an enquiry into the nights to mark as full", () => {
    expect(rangeForEnquiry("2027-01-20", "2027-01-23")).toEqual({ starts_on: "2027-01-20", ends_on: "2027-01-22" });
    expect(rangeForEnquiry("2027-01-20", null)).toEqual({ starts_on: "2027-01-20", ends_on: "2027-01-20" });
  });

  it("writes dates the way travellers read them", () => {
    expect(formatEnquiryDates("2027-01-15", "2027-01-18")).toBe("15 Jan 2027 to 18 Jan 2027 (3 nights)");
    expect(formatEnquiryDates("2027-01-15", "2027-01-16")).toBe("15 Jan 2027 to 16 Jan 2027 (1 night)");
    expect(formatEnquiryDates("2027-01-15")).toBe("15 Jan 2027");
    expect(formatBusyRange({ starts_on: "2027-01-15", ends_on: "2027-01-15" })).toBe("15 Jan 2027");
  });
});

describe("enquiry form", () => {
  const stayRules = { category: "guesthouse", maxGuests: 4, minNights: 2, busy };
  const good = { checkIn: "2027-01-12", checkOut: "2027-01-15", guests: "2", message: "Two of us, arriving by car." };

  it("accepts a complete stay enquiry", () => {
    expect(validateEnquiry(good, stayRules, today)).toEqual({});
  });

  it("asks for check-out after check-in, minimum nights and dates from today", () => {
    expect(validateEnquiry({ ...good, checkOut: "2027-01-12" }, stayRules, today).checkOut).toMatch(/after check-in/);
    expect(validateEnquiry({ ...good, checkOut: "2027-01-13" }, stayRules, today).checkOut).toMatch(/at least 2 nights/);
    expect(validateEnquiry({ ...good, checkIn: "2027-01-09" }, stayRules, today).checkIn).toMatch(/from today/);
  });

  it("refuses taken dates, too many guests and a short message", () => {
    expect(validateEnquiry({ ...good, checkIn: "2027-01-19", checkOut: "2027-01-21" }, stayRules, today).checkIn).toMatch(
      /already taken/,
    );
    expect(validateEnquiry({ ...good, guests: "5" }, stayRules, today).guests).toMatch(/up to 4/);
    expect(validateEnquiry({ ...good, message: "hi" }, stayRules, today).message).toMatch(/at least 10/);
  });

  it("needs only a date for tours", () => {
    const rules = { category: "tour", busy };
    expect(validateEnquiry({ ...good, checkOut: "" }, rules, today)).toEqual({});
    expect(validateEnquiry({ ...good, checkIn: "2027-01-21", checkOut: "" }, rules, today).checkIn).toMatch(/already taken/);
  });
});

describe("listing prices and offers", () => {
  it("knows which types are stays", () => {
    expect(isStayCategory("homestay")).toBe(true);
    expect(isStayCategory("eco_lodge")).toBe(true);
    expect(isStayCategory("tour")).toBe(false);
  });

  it("writes the price with its currency and what it covers", () => {
    expect(formatListingPrice(650, "ZAR", "night")).toBe("From ZAR 650 per night");
    expect(formatListingPrice(1250.5, "USD", "person")).toBe("From USD 1,250.50 per person");
    expect(formatListingPrice(0, "ZAR", "person")).toBe("Free");
    expect(formatListingPrice(null, "ZAR", "night")).toBe("");
  });

  it("shows an offer until its last day", () => {
    expect(offerIsLive("10% off", "2027-01-10", "2027-01-10")).toBe(true);
    expect(offerIsLive("10% off", "2027-01-09", "2027-01-10")).toBe(false);
    expect(offerIsLive("10% off", null, "2027-01-10")).toBe(true);
    expect(offerIsLive("", null, "2027-01-10")).toBe(false);
  });

  it("splits what's included into lines", () => {
    expect(splitInclusions("Breakfast\n- Wi-Fi\n\n• Parking")).toEqual(["Breakfast", "Wi-Fi", "Parking"]);
  });
});

describe("listing form with prices", () => {
  const base = {
    ...EMPTY_DRAFT,
    name: "Kaya Homestay",
    category: "homestay",
    country: "South Africa",
    description: "A family home in the forest with views over the valley and a warm welcome.",
    email: "hello@example.org",
  };

  it("accepts a listing with no price", () => {
    expect(validateListing(base)).toEqual({});
  });

  it("needs a number and what the price covers", () => {
    expect(validateListing({ ...base, priceFrom: "abc", priceUnit: "night" }).priceFrom).toBeTruthy();
    expect(validateListing({ ...base, priceFrom: "650", priceUnit: "" }).priceUnit).toBeTruthy();
    expect(validateListing({ ...base, priceFrom: "650", priceUnit: "night" })).toEqual({});
  });

  it("checks guests, nights, photos and the offer", () => {
    expect(validateListing({ ...base, maxGuests: "0" }).maxGuests).toBeTruthy();
    expect(validateListing({ ...base, minNights: "2.5" }).minNights).toBeTruthy();
    expect(validateListing({ ...base, photos: new Array(8).fill("https://x.example/a.jpg") }).photos).toBeTruthy();
    expect(validateListing({ ...base, offerEnds: "2027-02-01" }).offerText).toBeTruthy();
  });

  it("sends prices and details to the database", () => {
    const row = toListingRow({
      ...base,
      priceFrom: "650,50",
      priceUnit: "night",
      maxGuests: "4",
      minNights: "2",
      inclusions: "Breakfast\nWi-Fi",
      offerText: " Stay 3, pay 2 ",
    });
    expect(row.price_from).toBe(650.5);
    expect(row.price_unit).toBe("night");
    expect(row.max_guests).toBe(4);
    expect(row.min_nights).toBe(2);
    expect(row.inclusions).toEqual(["Breakfast", "Wi-Fi"]);
    expect(row.offer_text).toBe("Stay 3, pay 2");
    expect(row.offer_ends).toBeNull();
  });

  it("drops minimum nights and the price unit when they don't apply", () => {
    const row = toListingRow({ ...base, category: "tour", minNights: "2", priceUnit: "person" });
    expect(row.min_nights).toBeNull();
    expect(row.price_unit).toBeNull();
  });
});

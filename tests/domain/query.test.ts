import { describe, expect, it } from "vitest";
import {
  buildActiveFilterChips,
  buildDashboardHref,
  buildExportHref,
  cityDatabaseValue,
  DEFAULT_QUERY,
  getActivePreset,
  hasActiveView,
  parseDashboardQuery,
  validateFilterOptions,
} from "@/lib/domain/query";
import { UNKNOWN_CITY } from "@/lib/domain/constants";

const OPTIONS = {
  channels: ["Website", "Mobile app", "Marketplace", "Store"],
  categories: ["Cookware", "Decor", "Furniture", "Lighting", "Storage", "Textiles"],
  cities: ["Bengaluru", "Chennai", "Delhi", "Hyderabad", "Mumbai", "Pune", UNKNOWN_CITY],
};

describe("parseDashboardQuery", () => {
  it("uses the 2026 overview defaults when the URL is empty", () => {
    expect(parseDashboardQuery({})).toEqual(DEFAULT_QUERY);
  });

  it("reads valid filters, table state and page", () => {
    expect(
      parseDashboardQuery({
        from: "2025-03-01",
        to: "2025-03-31",
        channel: "Website",
        category: "Decor",
        city: UNKNOWN_CITY,
        q: "  HG-10412 ",
        status: "Returned",
        sort: "amount",
        dir: "asc",
        page: "3",
      }),
    ).toEqual({
      from: "2025-03-01",
      to: "2025-03-31",
      channel: "Website",
      category: "Decor",
      city: "Unknown",
      weekday: null,
      hour: null,
      q: "HG-10412",
      status: "Returned",
      sort: "amount",
      dir: "asc",
      page: 3,
    });
  });

  it("reads a heatmap weekday and hour only as a complete, in-range pair", () => {
    expect(parseDashboardQuery({ weekday: "5", hour: "20" })).toMatchObject({
      weekday: 5,
      hour: 20,
    });

    const incomplete = parseDashboardQuery({ weekday: "5" });
    expect(incomplete.weekday).toBeNull();
    expect(incomplete.hour).toBeNull();

    const outOfRange = parseDashboardQuery({ weekday: "7", hour: "20" });
    expect(outOfRange.weekday).toBeNull();
    expect(outOfRange.hour).toBeNull();

    const badHour = parseDashboardQuery({ weekday: "1", hour: "24" });
    expect(badHour.weekday).toBeNull();
    expect(badHour.hour).toBeNull();

    const notNumeric = parseDashboardQuery({ weekday: "Mon", hour: "8pm" });
    expect(notNumeric.weekday).toBeNull();
    expect(notNumeric.hour).toBeNull();
  });

  it("falls back safely for invalid or out-of-dataset values", () => {
    const query = parseDashboardQuery({
      from: "2026-12-31",
      to: "2026-01-01",
      status: "Refunded",
      sort: "profit",
      dir: "sideways",
      page: "-5",
    });

    expect(query.from).toBe("2026-01-01");
    expect(query.to).toBe("2026-12-31");
    expect(query.status).toBe("all");
    expect(query.sort).toBe("ordered");
    expect(query.dir).toBe("desc");
    expect(query.page).toBe(1);

    expect(parseDashboardQuery({ from: "2024-01-01", to: "2024-12-31" }).from).toBe(
      "2026-01-01",
    );
    expect(parseDashboardQuery({ page: "abc" }).page).toBe(1);
  });

  it("accepts the first value when a parameter is repeated", () => {
    expect(parseDashboardQuery({ channel: ["Website", "Store"] }).channel).toBe(
      "Website",
    );
  });
});

describe("filter normalisation", () => {
  it("drops filter values that are not in the database", () => {
    const query = {
      ...DEFAULT_QUERY,
      channel: "Phone",
      category: "Toys",
      city: "Atlantis",
    };
    expect(validateFilterOptions(query, OPTIONS)).toMatchObject({
      channel: null,
      category: null,
      city: null,
    });
  });

  it("keeps valid named and unknown city filters", () => {
    expect(
      validateFilterOptions({ ...DEFAULT_QUERY, city: UNKNOWN_CITY }, OPTIONS).city,
    ).toBe(UNKNOWN_CITY);
    expect(validateFilterOptions({ ...DEFAULT_QUERY, city: "Pune" }, OPTIONS).city).toBe(
      "Pune",
    );
  });

  it("maps the Unknown city label to a null database value", () => {
    expect(cityDatabaseValue(null)).toBeUndefined();
    expect(cityDatabaseValue(UNKNOWN_CITY)).toBeNull();
    expect(cityDatabaseValue("Pune")).toBe("Pune");
  });
});

describe("URL building", () => {
  it("keeps the default URL clean", () => {
    expect(buildDashboardHref(DEFAULT_QUERY)).toBe("/");
    expect(buildExportHref(DEFAULT_QUERY)).toBe("/api/export");
  });

  it("adds filters and resets the page", () => {
    const pageThree = { ...DEFAULT_QUERY, page: 3 };
    expect(
      buildDashboardHref(
        pageThree,
        { channel: "Website", city: "Bengaluru" },
        { resetPage: true },
      ),
    ).toBe("/?channel=Website&city=Bengaluru");
    expect(buildDashboardHref(pageThree, { page: 4 })).toBe("/?page=4");
  });

  it("includes custom dates, search, non-default status and sorting", () => {
    expect(
      buildDashboardHref(
        { ...DEFAULT_QUERY, from: "2025-01-01", to: "2025-12-31" },
        { q: "HG 1", status: "Cancelled", sort: "amount", dir: "asc" },
        { resetPage: true },
      ),
    ).toBe(
      "/?from=2025-01-01&to=2025-12-31&q=HG+1&status=Cancelled&sort=amount&dir=asc",
    );
  });

  it("does not put a page number in the export link", () => {
    const query = {
      ...DEFAULT_QUERY,
      channel: "Website",
      page: 9,
    };
    expect(buildExportHref(query)).toBe("/api/export?channel=Website");
  });

  it("carries the selected weekday and hour into dashboard and export links", () => {
    const query = {
      ...DEFAULT_QUERY,
      weekday: 5,
      hour: 20,
      page: 4,
    };
    expect(buildDashboardHref(query, {}, { resetPage: true })).toBe(
      "/?weekday=5&hour=20",
    );
    expect(buildExportHref(query)).toBe("/api/export?weekday=5&hour=20");
  });

  it("summarises active filters as removable chips", () => {
    const query = {
      from: "2025-01-01",
      to: "2025-12-31",
      channel: "Website",
      category: "Furniture",
      city: UNKNOWN_CITY,
      weekday: 5,
      hour: 20,
      q: "HG-17",
      status: "Delivered" as const,
      sort: "amount" as const,
      dir: "asc" as const,
      page: 3,
    };
    const chips = buildActiveFilterChips(query);

    expect(chips.map((chip) => [chip.key, chip.label])).toEqual([
      ["period", "Period: 1 Jan - 31 Dec 2025"],
      ["channel", "Channel: Website"],
      ["category", "Category: Furniture"],
      ["city", "City: Unknown (not recorded)"],
      ["time", "Time: Sat 20:00-20:59"],
      ["status", "Status: Delivered"],
      ["search", 'Search: "HG-17"'],
    ]);

    expect(chips.find((chip) => chip.key === "channel")?.href).toBe(
      "/?from=2025-01-01&to=2025-12-31&category=Furniture&city=Unknown&weekday=5&hour=20&q=HG-17&status=Delivered&sort=amount&dir=asc",
    );
    expect(chips.find((chip) => chip.key === "time")?.href).toBe(
      "/?from=2025-01-01&to=2025-12-31&channel=Website&category=Furniture&city=Unknown&q=HG-17&status=Delivered&sort=amount&dir=asc",
    );
    expect(chips.find((chip) => chip.key === "period")?.href).toBe(
      "/?channel=Website&category=Furniture&city=Unknown&weekday=5&hour=20&q=HG-17&status=Delivered&sort=amount&dir=asc",
    );
    expect(buildActiveFilterChips(DEFAULT_QUERY)).toEqual([]);
  });

  it("recognises presets and active views", () => {
    expect(getActivePreset(DEFAULT_QUERY)).toBe("2026");
    expect(getActivePreset({ ...DEFAULT_QUERY, from: "2025-01-01", to: "2025-12-31" })).toBe(
      "2025",
    );
    expect(
      getActivePreset({
        ...DEFAULT_QUERY,
        from: "2025-01-01",
        to: "2026-12-31",
      }),
    ).toBe("all");
    expect(getActivePreset({ ...DEFAULT_QUERY, to: "2026-06-30" })).toBeNull();

    expect(hasActiveView(DEFAULT_QUERY)).toBe(false);
    expect(hasActiveView({ ...DEFAULT_QUERY, page: 4 })).toBe(false);
    expect(hasActiveView({ ...DEFAULT_QUERY, q: "HG-1" })).toBe(true);
    expect(hasActiveView({ ...DEFAULT_QUERY, weekday: 5, hour: 20 })).toBe(true);
  });
});

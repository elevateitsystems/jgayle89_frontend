/**
 * DEMO DATA — additional fictional members spread across many states, so search, birthday and regional-group
 * tools have something to work with. Ids continue after the accounts in data/users.ts (usr_020 onwards).
 */
import type { MemberBranch } from "../../types/index.ts";

export interface DemoMember {
  id: string;
  name: string;
  email: string;
  userType: "veteran" | "civilian";
  branch?: MemberBranch;
  city: string;
  state: string;
  zip: string;
  tier: "Free" | "Plus" | "Pro";
  joined: string;
  /** Fixed date of birth, or a birth year plus "days from today" so upcoming birthdays always exist. */
  dob?: string;
  birthdayIn?: { year: number; days: number };
  optIn: boolean;
  suspended?: boolean;
}

type Row = [name: string, userType: "veteran" | "civilian", branch: MemberBranch | "", city: string, state: string, zip: string, tier: DemoMember["tier"], joined: string, dob: string, optIn: boolean];

// dob: "YYYY-MM-DD", "" (not given), or "YYYY+N" = born in YYYY with a birthday N days from today.
const rows: Row[] = [
  ["Marisol Vega", "veteran", "Army", "West Palm Beach", "FL", "33401", "Pro", "2026-01-14", "1987+3", true],
  ["Derrick Holloway", "veteran", "Navy", "Jacksonville", "FL", "32202", "Pro", "2026-03-22", "1979-07-09", true],
  ["Priscilla Grant", "veteran", "Air Force", "Orlando", "FL", "32801", "Pro", "2026-06-18", "1991+19", false],
  ["Andre Whitfield", "veteran", "Marine Corps", "Miami", "FL", "33101", "Pro", "2026-08-27", "1984-02-29", true],
  ["Celeste Marin", "veteran", "Army", "Pensacola", "FL", "32502", "Plus", "2026-02-09", "1993+11", true],
  ["Howard Pike", "civilian", "", "Tallahassee", "FL", "32301", "Pro", "2026-04-30", "1968-11-30", false],
  ["Naomi Bass", "veteran", "Army", "Atlanta", "GA", "30303", "Pro", "2026-02-02", "1982+27", true],
  ["Wesley Odom", "civilian", "", "Savannah", "GA", "31401", "Free", "2026-07-16", "", false],
  ["Tamika Rhodes", "veteran", "Navy", "Birmingham", "AL", "35203", "Pro", "2026-05-11", "1975-03-18", true],
  ["Curtis Lam", "veteran", "Air Force", "Huntsville", "AL", "35801", "Plus", "2026-09-03", "1990-12-04", false],
  ["Evelyn Shore", "civilian", "", "Charleston", "SC", "29401", "Pro", "2026-03-05", "1996+8", true],
  ["Rafael Quintero", "veteran", "Marine Corps", "Houston", "TX", "77002", "Pro", "2026-01-28", "1986-06-21", true],
  ["Bernadette Cole", "veteran", "Army", "Austin", "TX", "78701", "Free", "2026-10-09", "1972+52", false],
  ["Gideon Park", "civilian", "", "Dallas", "TX", "75201", "Plus", "2026-06-24", "2000-01-15", true],
  ["Latoya Ferrell", "veteran", "Coast Guard", "Charlotte", "NC", "28202", "Pro", "2026-04-02", "1989+14", true],
  ["Simon Achebe", "civilian", "", "Raleigh", "NC", "27601", "Free", "2026-11-06", "1994-08-12", false],
  ["Harriet Munoz", "veteran", "Army", "Richmond", "VA", "23219", "Plus", "2026-02-19", "1965-12-17", true],
  ["Owen Brannigan", "veteran", "Navy", "San Diego", "CA", "92101", "Pro", "2026-07-29", "1998+1", true],
  ["Yvette Duong", "civilian", "", "Sacramento", "CA", "95814", "Plus", "2026-09-21", "1981-05-02", false],
  ["Franklin Ames", "veteran", "Air Force", "Phoenix", "AZ", "85004", "Free", "2026-03-30", "1958-10-10", false],
  ["Ingrid Solberg", "veteran", "Army", "Denver", "CO", "80202", "Pro", "2026-05-27", "1992+23", true],
  ["Malik Turner", "veteran", "Marine Corps", "Nashville", "TN", "37203", "Plus", "2026-01-20", "1995-04-07", true],
  ["Dolores Ibanez", "civilian", "", "Louisville", "KY", "40202", "Free", "2026-08-04", "", false],
  ["Russell Kettering", "veteran", "Army", "Columbus", "OH", "43215", "Pro", "2026-04-13", "1977+40", true],
  ["Anita Raman", "civilian", "", "Chicago", "IL", "60601", "Pro", "2026-06-02", "1988-09-25", true],
  ["Leon Vasquez", "veteran", "Navy", "Detroit", "MI", "48226", "Free", "2026-10-24", "1983-12-28", false],
  ["Cora Lindqvist", "veteran", "Space Force", "Madison", "WI", "53703", "Plus", "2026-07-07", "1999+6", true],
  ["Tobias Renner", "civilian", "", "Minneapolis", "MN", "55401", "Free", "2026-02-26", "1971-01-31", false],
  ["Shauna Pratt", "veteran", "Air Force", "Albany", "NY", "12207", "Pro", "2026-03-16", "1985-11-12", true],
  ["Vincent Moreau", "veteran", "Army", "Pittsburgh", "PA", "15222", "Plus", "2026-09-12", "1962+75", false],
  ["Hana Sato", "civilian", "", "Seattle", "WA", "98101", "Plus", "2026-05-08", "1997-07-23", true],
  ["Grady Whitaker", "veteran", "Marine Corps", "Oklahoma City", "OK", "73102", "Free", "2026-11-15", "2001+17", true],
  ["Esme Delacroix", "veteran", "Navy", "New Orleans", "LA", "70112", "Pro", "2026-06-29", "1980-06-30", false],
  ["Julian Mercer", "civilian", "", "Las Vegas", "NV", "89101", "Free", "2026-01-31", "1990-02-11", false],
];

export const DEMO_MEMBER_FIRST_ID = 20;

export const demoMembers: DemoMember[] = rows.map(([name, userType, branch, city, state, zip, tier, joined, dob, optIn], i) => {
  const relative = /^(\d{4})\+(\d+)$/.exec(dob);
  return {
    id: `usr_${String(DEMO_MEMBER_FIRST_ID + i).padStart(3, "0")}`,
    name,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`,
    userType,
    branch: branch || undefined,
    city, state, zip, tier, joined,
    dob: relative ? undefined : dob || undefined,
    birthdayIn: relative ? { year: Number(relative[1]), days: Number(relative[2]) } : undefined,
    optIn,
    suspended: i === 29,
  };
});

import { describe, expect, it } from "vitest"

import { describeShareTotal, formatShare, isFullTotal, parseShare, splitAmount } from "@/lib/business/shares"
import { propertyInputSchema } from "@/lib/schemas"

/** Spec 002 — docs/specs/002-familles/spec.md */

const propertyWith = (shares: string[]) =>
  propertyInputSchema.safeParse({
    name: "T2 Canal",
    type: "appartement",
    address: { street: "1 rue A", complement: "", postalCode: "75010", city: "Paris", country: "France" },
    surface: 40,
    rooms: 2,
    furnished: false,
    defaultRent: 800,
    defaultCharges: 50,
    notes: "",
    familyId: "fam-1",
    shares: shares.map((share, i) => ({ memberId: `m${i}`, share })),
  })

describe("002 — saisie des parts", () => {
  it("002/AC-3 : trois fois 1/3 font exactement 100 %", () => {
    expect(isFullTotal(["1/3", "1/3", "1/3"])).toBe(true)
    expect(propertyWith(["1/3", "1/3", "1/3"]).success).toBe(true)
    expect(formatShare("1/3")).toBe("1/3 (≈ 33,33 %)")
  })

  it("002/AC-4 : pourcentages et fractions se mélangent, la saisie est conservée", () => {
    const parsed = propertyWith(["2/4", "25 %", "25"])
    expect(parsed.success).toBe(true)
    expect(parsed.data?.shares?.map((item) => item.share)).toEqual(["2/4", "25 %", "25"])
    expect(formatShare("2/4")).toBe("2/4 (50 %)")
    expect(formatShare("25")).toBe("25 %")
  })

  it("002/AC-5 : le total doit être exact", () => {
    expect(describeShareTotal(["1/2", "1/4", "1/5"])).toBe("Le total est de 95 %. Il manque 5 %.")
    expect(describeShareTotal(["1/2", "1/4", "3/10"])).toBe("Le total est de 105 %. Il dépasse de 5 %.")
    expect(describeShareTotal(["33,33 %", "33,33 %", "33,33 %"])).toBe("Le total est de 99,99 %. Il manque 0,01 %.")
    expect(describeShareTotal(["1/3", "1/3", "33,33 %"])).toBe("Le total est de 99,99 %. Il manque 0,01 %.")
    for (const shares of [
      ["1/2", "1/4", "1/5"],
      ["1/2", "1/4", "3/10"],
      ["33,33 %", "33,33 %", "33,33 %"],
    ]) {
      expect(propertyWith(shares).success).toBe(false)
    }
  })

  it.each(["1/0", "4/3", "-1/2", "1,5/3", "120 %", "33,333 %", "abc"])("002/AC-6 : « %s » est refusé", (share) => {
    expect(parseShare(share)).toBeNull()
    expect(propertyWith([share, "1/2"]).error?.issues.some((issue) => issue.path.join(".") === "shares.0.share")).toBe(
      true
    )
  })
})

describe("002 — partage au centime", () => {
  it("002/AC-7 : 1 000 € en trois tiers", () => {
    expect(splitAmount(1000, ["1/3", "1/3", "1/3"])).toEqual([333.34, 333.33, 333.33])
  })

  it("002/AC-10 : aucun centime n'est perdu", () => {
    expect(splitAmount(1000.01, ["1/2", "1/2"])).toEqual([500.01, 500])
  })

  it("002/AC-10 : le centime restant va au plus fort reste", () => {
    // 0,10 € : 3,33 / 6,67 centimes → le second a le plus fort reste.
    expect(splitAmount(0.1, ["1/3", "2/3"])).toEqual([0.03, 0.07])
  })

  it("002/AC-10 : la somme est exacte pour des montants et parts variés", () => {
    for (const shares of [
      ["1/7", "2/7", "4/7"],
      ["33,33 %", "33,33", "33,34 %"],
      ["1/3", "1/6", "50 %"],
    ]) {
      for (const amount of [0.01, 0.02, 19.99, 850, 1270.55, 99999.97]) {
        const cents = splitAmount(amount, shares)!.reduce((total, part) => total + Math.round(part * 100), 0)
        expect(cents).toBe(Math.round(amount * 100))
      }
    }
  })

  it("ne répartit pas si le total n'est pas 100 %", () => {
    expect(splitAmount(100, ["1/2", "1/4"])).toBeNull()
  })
})

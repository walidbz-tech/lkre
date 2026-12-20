/**
 * Parts de propriété, saisies en pourcentage (« 40 », « 33,33 % ») ou en
 * fraction (« 1/3 »). Les calculs se font en entiers : trois fois 1/3 font
 * exactement 100 %.
 */

interface Fraction {
  n: bigint
  d: bigint
}

const ZERO = BigInt(0)
const ONE = BigInt(1)
const HUNDREDTHS = BigInt(10_000)

export const SHARE_ERROR = "Saisissez un pourcentage (40 %) ou une fraction (1/3)."

/** Lit une part comprise entre 0 et 1, ou retourne `null` si la saisie est invalide. */
export function parseShare(input: string): Fraction | null {
  const raw = input.replace(/\s/g, "")
  const fraction = /^(\d{1,9})\/(\d{1,9})$/.exec(raw)
  if (fraction) {
    const n = BigInt(fraction[1])
    const d = BigInt(fraction[2])
    return d > ZERO && n <= d ? { n, d } : null
  }
  const percent = /^(\d{1,3})(?:[.,](\d{1,2}))?%?$/.exec(raw)
  if (!percent) return null
  const n = BigInt(percent[1]) * BigInt(100) + BigInt((percent[2] ?? "").padEnd(2, "0"))
  return n <= HUNDREDTHS ? { n, d: HUNDREDTHS } : null
}

export function isPositiveShare(share: string): boolean {
  return (parseShare(share)?.n ?? ZERO) > ZERO
}

/** Somme exacte des parts, ou `null` si l'une d'elles est invalide. */
function sumShares(shares: string[]): Fraction | null {
  let total: Fraction = { n: ZERO, d: ONE }
  for (const share of shares) {
    const value = parseShare(share)
    if (!value) return null
    total = { n: total.n * value.d + value.n * total.d, d: total.d * value.d }
  }
  return total
}

export function isFullTotal(shares: string[]): boolean {
  const total = sumShares(shares)
  return total !== null && total.n === total.d
}

const percentFormatter = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })

/** Centièmes de pourcent → « 33,33 % ». */
function formatHundredths(value: bigint): string {
  return `${percentFormatter.format(Number(value) / 100)} %`
}

/**
 * Total des parts en clair. Un total inexact n'est jamais affiché « 100 % » :
 * il est arrondi en s'éloignant de 100.
 */
export function describeShareTotal(shares: string[]): string | null {
  const total = sumShares(shares)
  if (!total) return null
  const scaled = total.n * HUNDREDTHS
  if (total.n === total.d) return "Le total est de 100 %."
  if (total.n < total.d) {
    const value = scaled / total.d
    return `Le total est de ${formatHundredths(value)}. Il manque ${formatHundredths(HUNDREDTHS - value)}.`
  }
  const value = (scaled + total.d - ONE) / total.d
  return `Le total est de ${formatHundredths(value)}. Il dépasse de ${formatHundredths(value - HUNDREDTHS)}.`
}

/** Équivalent en pourcentage : « 50 % », ou « ≈ 33,33 % » s'il est arrondi. */
export function shareAsPercent(share: string): string {
  const value = parseShare(share)
  if (!value) return "—"
  const scaled = value.n * HUNDREDTHS
  const rounded = (scaled * BigInt(2) + value.d) / (value.d * BigInt(2))
  return `${scaled % value.d === ZERO ? "" : "≈ "}${formatHundredths(rounded)}`
}

/** Part telle que saisie, avec son équivalent si c'est une fraction : « 1/3 (≈ 33,33 %) ». */
export function formatShare(share: string): string {
  return share.includes("/") ? `${share.trim()} (${shareAsPercent(share)})` : shareAsPercent(share)
}

/**
 * Partage un montant selon des parts, au centime près. Les centimes restants
 * vont aux plus forts restes puis, à égalité, dans l'ordre des parts.
 * Retourne `null` si le total des parts n'est pas exactement 1.
 */
export function splitAmount(amount: number, shares: string[]): number[] | null {
  if (!isFullTotal(shares)) return null
  const cents = BigInt(Math.round(amount * 100))
  const lines = shares.map((share, index) => {
    const { n, d } = parseShare(share)!
    const exact = cents * n
    return { index, cents: exact / d, rest: exact % d, d }
  })
  let left = cents - lines.reduce((total, line) => total + line.cents, ZERO)
  const byRest = [...lines].sort((a, b) => {
    const difference = b.rest * a.d - a.rest * b.d
    return difference > ZERO ? 1 : difference < ZERO ? -1 : a.index - b.index
  })
  for (const line of byRest) {
    if (left === ZERO) break
    line.cents += ONE
    left -= ONE
  }
  return lines.map((line) => Number(line.cents) / 100)
}

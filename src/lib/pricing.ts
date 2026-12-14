/**
 * Single source of truth for the access price.
 * The price is $80 USD, charged through M-Pesa in KES.
 * Set NEXT_PUBLIC_USD_KES_RATE to keep the KES amount in line with the market rate.
 */
export const PRICE_USD = 80;

const rate = Number(process.env.NEXT_PUBLIC_USD_KES_RATE);
export const USD_KES_RATE = Number.isFinite(rate) && rate > 0 ? rate : 129;

/** KES amount actually charged on M-Pesa (whole shillings, rounded up). */
export const PRICE_KES = Math.ceil(PRICE_USD * USD_KES_RATE);

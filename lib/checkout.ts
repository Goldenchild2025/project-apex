import type Stripe from 'stripe';

export const liveDatabase = 'https://flqxswsiescshbdzcqwj.supabase.co';
export const testDatabase = 'https://yixieujxjygnphefhtzm.supabase.co';

export function checkoutEnvironment(key:string,url:string) {
  const db = url.replace(/\/$/,'');
  const env = process.env.VERCEL_ENV;
  if (db === liveDatabase) {
    const production = env === 'production' || (!env && !!process.env.NEXT_PUBLIC_SITE_URL);
    return production && key.startsWith('sk_live_');
  }
  return db === testDatabase && env !== 'production' && key.startsWith('sk_test_');
}

export const prices={boost:1500,featured:2500,pro:7500} as const;
export function validPrice(price:Stripe.Price,tier:keyof typeof prices) {
  return price.currency==='usd' && price.unit_amount===prices[tier] &&
    (tier==='pro' ? price.recurring?.interval==='month' && price.recurring.interval_count===1 : !price.recurring);
}

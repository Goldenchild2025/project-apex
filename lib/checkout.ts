import type Stripe from 'stripe';

// Staging must never process live charges or target the production database.
export function checkoutEnvironment(key:string,url:string) {
  return key.startsWith('sk_test_') && url.replace(/\/$/,'')==='https://yixieujxjygnphefhtzm.supabase.co';
}

export const prices={boost:1500,featured:2500,pro:7500} as const;
export function validPrice(price:Stripe.Price,tier:keyof typeof prices) {
  return price.currency==='usd' && price.unit_amount===prices[tier] &&
    (tier==='pro' ? price.recurring?.interval==='month' && price.recurring.interval_count===1 : !price.recurring);
}

// Public daily-average reference rate, not a checkout/card conversion quote.
export function createExchangeRateProvider({fetcher=fetch,clock=()=>Date.now()}={}) {
  let cached=null,expires=0,pending;
  return async function getRate() {
    if(clock()<expires)return cached;
    if(pending)return pending;
    pending=(async()=>{
      try {
        const response=await fetcher('https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=1',{signal:AbortSignal.timeout(7000)});
        if(!response.ok)throw Error('Rate unavailable');
        const data=await response.json(),row=data.observations?.at(-1);
        const rate=Number(row?.FXUSDCAD?.v),date=row?.d;
        const age=clock()-Date.parse(`${date}T00:00:00Z`);
        if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(age)||age< -86400000||age>7*86400000)throw Error('Rate invalid or stale');
        cached={rate,date};expires=clock()+6*60*60*1000;
      } catch {
        cached=null;expires=clock()+60000;
      }
      return cached;
    })().finally(()=>{pending=null;});
    return pending;
  };
}
export const getExchangeRate=createExchangeRateProvider();

export function checkPrice(product,maximum,fx) {
  const amount=product.price;
  const valid=typeof amount==='number'&&Number.isFinite(amount)&&amount>=0;
  const canConvert=Number.isFinite(fx?.rate)&&fx.rate>0;
  // Round upwards to cents so fractional cents never incorrectly pass a budget.
  const converted=valid&&canConvert?Math.ceil((amount*fx.rate-1e-9)*100)/100:null;
  const currencyAssumed=!product.currency;
  const cadAmount=valid&&product.currency!=='USD'?amount:null;
  const usdEquivalentCad=product.currency==='CAD'?null:converted;
  const status=!valid||(!['CAD','USD',null,undefined].includes(product.currency))||
    (product.currency!=='CAD'&&!canConvert)?'unavailable':
    ((product.currency==='CAD'&&amount>maximum)||(product.currency==='USD'&&converted>maximum)?'over-budget':
      currencyAssumed&&converted>maximum?'usd-may-exceed':'within-budget');
  return {cadAmount,usdEquivalentCad,rate:canConvert?fx.rate:null,rateDate:canConvert?fx.date:null,status,currencyAssumed};
}

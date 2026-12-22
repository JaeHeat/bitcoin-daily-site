// A scheduled caller has no database access and receives no application data.
export const config={schedule:'17 * * * *'};
export default async function(){
  const token=process.env.CC_RECOVERY_TOKEN;
  if(!/^[A-Za-z0-9_-]{43}$/.test(token||''))throw Error('Recovery credential unavailable');
  const res=await fetch('https://bitcoindaily.app/api/coaching/recover',{
    method:'POST',headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(24000)
  });
  if(res.status!==204)throw Error('Coaching recovery requires review (HTTP '+res.status+')');
  console.log('Coaching recovery completed');
}

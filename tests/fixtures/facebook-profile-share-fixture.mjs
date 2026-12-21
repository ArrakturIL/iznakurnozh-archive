// Loaded only by the test runner. Keep the browser and API real; Facebook stays offline in CI.
if(process.env.STAMP_TEST_DB?.startsWith('file:')){
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async(input,options)=>{
    const url=new URL(input instanceof Request?input.url:String(input));
    if(url.origin!=='https://www.facebook.com'||!url.pathname.startsWith('/share/'))return originalFetch(input,options);
    if(options?.redirect!=='manual'||options?.credentials!=='omit'||options?.method!=='GET'||url.search||!options.signal)
      throw new Error('Invalid profile redirect request in fixture');
    return url.pathname==='/share/OnlyForFixtureA1/'
      ? new Response(null,{status:302,headers:{Location:'/profile.php?id=999000111222333&rdid=test'}})
      : new Response(null,{status:302,headers:{Location:'/login.php'}});
  };
}

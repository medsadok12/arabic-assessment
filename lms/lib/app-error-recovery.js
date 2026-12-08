const RETRY_KEY='aarem:asset-recovery';
const RETRY_WINDOW=60000;

export function isAssetLoadingError(error){
 const message=typeof error==='string'?error:error?.message||'';
 return error?.name==='ChunkLoadError'||error?.code==='CSS_CHUNK_LOAD_FAILED'||
  /ChunkLoadError|Loading (?:CSS )?chunk .+ failed|Failed to (?:fetch dynamically imported module|load chunk)|Importing a module script failed/i.test(message);
}

// Refresh a broken deployment reference once per path, never in a reload loop.
// No cookies, login data, progress, or unrelated browser storage are cleared.
export function recoverAssetError(error,environment={}){
 if(!isAssetLoadingError(error))return false;
 try{
  const location=environment.location||globalThis.window?.location;
  const storage=environment.storage||globalThis.window?.sessionStorage;
  const now=environment.now??Date.now(),path=location?.pathname||'/';
  if(!location?.reload||!storage)return false;
  const stored=storage.getItem(RETRY_KEY);
  let previous=null;try{previous=JSON.parse(stored||'null')}catch{}
  if(previous?.path===path&&Number.isFinite(previous.at)&&now>=previous.at&&now-previous.at<RETRY_WINDOW)return false;
  storage.setItem(RETRY_KEY,JSON.stringify({path,at:now}));
  location.reload();return true;
 }catch{return false}
}

// reset() alone reuses the same broken router/chunk state after a deployment.
export function retryAppPage(reset,location=globalThis.window?.location){
 try{if(location?.reload){location.reload();return}}catch{}
 reset?.();
}

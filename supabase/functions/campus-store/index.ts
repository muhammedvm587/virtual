// Set this digest at deployment. The raw credential lives only on the game server.
const digest = "CONFIGURE_SHA256_ON_DEPLOY";
const project = Deno.env.get("SUPABASE_URL")!;
const secret = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const bucket = "campus-stage";
const records = /^campus:(stage:v1|wallet:v1:(public|solo|room-[A-F0-9]{12})|rooms\/(public|room-[A-F0-9]{12})\.json)$/;
const part = /^sb-part-[0-9a-f-]{36}$/;
const uuid = /^[0-9a-f-]{36}$/i;
const limit = 3000000;
function reply(status: number, body: BodyInit | null = null) {
  return new Response(body,{status, headers:{"Cache-Control":"private, no-store"}});
}
async function internal(path: string, method="GET", body?: BodyInit, binary=false) {
  const headers = new Headers({apikey:secret});
  if (!secret.startsWith("sb_secret_")) headers.set("Authorization","Bearer "+secret);
  if (body) headers.set("Content-Type",binary?"application/octet-stream":"application/json");
  if (path.startsWith("/rest/") && method!=="GET") headers.set("Prefer","return=representation");
  return await fetch(project+path, {method,headers,body,signal:AbortSignal.timeout(12000)});
}
async function authorized(req: Request) {
  const value=req.headers.get("x-campus-token") || "";
  if(value.length!==85 || digest.length!==64)return false;
  const bytes=new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
  let diff=0;
  for(let i=0;i<32;i++)diff |= bytes[i]^parseInt(digest.slice(2*i,2*i+2),16);
  return diff===0;
}
Deno.serve(async req=>{
  try{
    if(!await authorized(req))return reply(401);
    const {searchParams:p}=new URL(req.url);
    const k=p.get("key") || "";
    const method=req.method;
    if(k==="setup" && method==="POST"){
      const info=await internal("/storage/v1/bucket/"+bucket);
      if(info.ok)return reply((await info.json()).public===false?200:409);
      const created=await internal("/storage/v1/bucket","POST",JSON.stringify({
        id:bucket,name:bucket,public:false,file_size_limit:limit,
        allowed_mime_types:["application/octet-stream"]
      }));
      return reply(created.ok?201:502);
    }
    if(part.test(k)){
      const base="/storage/v1/object/"+bucket;
      if(method==="GET"){
        const file=await internal(base+"/"+k);
        return file.ok?reply(200,file.body):reply(502);
      }
      if(method==="PUT"){
        const bytes=await req.arrayBuffer();
        if(!bytes.byteLength||bytes.byteLength>limit)return reply(413);
        const saved=await internal(base+"/"+k,"POST",bytes,true);
        return reply(saved.ok?201:502);
      }
      if(method==="DELETE"){
        const removed=await internal(base,"DELETE",JSON.stringify({prefixes:[k]}));
        return reply(removed.ok?204:502);
      }
      return reply(405);
    }
    if(!records.test(k))return reply(400);
    const table="/rest/v1/campus_records";
    const row=table+"?key=eq."+encodeURIComponent(k);
    if(method==="GET"){
      const res=await internal(row+"&select=etag,data");
      if(!res.ok)return reply(502);
      const data=await res.json();
      return Response.json(data[0]??null,{headers:{"Cache-Control":"private, no-store"}});
    }
    if(method!=="PUT")return reply(405);
    const {data,etag,previous}=await req.json();
    if(!data || typeof data!=="object" || !uuid.test(etag) || (previous!=null&&!uuid.test(previous)))return reply(400);
    // Insert-if-absent or update only the exact revision read by the game.
    const res=await internal(previous?row+"&etag=eq."+previous:table,previous?"PATCH":"POST",
      JSON.stringify({key:k,etag,data,written_at:new Date().toISOString()}));
    if(res.status===409)return reply(409);
    if(!res.ok)return reply(502);
    return reply((await res.json()).length===1?200:409);
  }catch{return reply(503)}
});


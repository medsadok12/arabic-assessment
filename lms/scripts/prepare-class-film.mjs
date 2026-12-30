// The upload is a temporary, private transfer. Never expose the source media
// or user details in build output. After first import verify storage directly.
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { classMedia, classMovie, classPoster, withClassFilm, withClassMedia } from '../lib/introductions-film.mjs';
import { introductionsDelivery } from '../lib/introductions-delivery.mjs';
import { withM177Delivery } from '../lib/m177-delivery.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const transfer = 'arem-l02-classroom-' + classMedia[classMovie].slice(0,12);

export async function storeFilmMedia({client, storage, filePath, pool}, {media, movie, parts, transfer}) {
  for (const [name,id] of Object.entries(media)) {
    const key=filePath(id);
    let {data}=await storage.download(key);
    if (!data) {
      const film=name===movie;
      const names=film ? Array.from({length:parts},(_,i)=>'video-'+String(i).padStart(2,'0')) : ['cover.webp'];
      const chunks=new Array(names.length);
      await pool(names,4,async part=>{
        const {data:row,error}=await client.from('owner_study_assets').select('content_b64')
          .eq('slug',transfer).eq('file_path',part).single();
        if(error||!row?.content_b64)throw Error('Missing private classroom transfer');
        chunks[names.indexOf(part)]=Buffer.from(row.content_b64,'base64');
      });
      const bytes=Buffer.concat(chunks);
      if(digest(bytes)!==id)throw Error('Classroom media transfer mismatch');
      const {error}=await storage.upload(key,bytes,{
        contentType:film?'video/mp4':'image/webp',cacheControl:'0',upsert:false,
      });
      if(error&&Number(error.statusCode)!==409&&!/duplicate|already exists/i.test(error.message))
        throw Error('Classroom media upload failed');
      data=(await storage.download(key)).data;
    }
    if(!data||digest(Buffer.from(await data.arrayBuffer()))!==id)throw Error('Invalid classroom media');
  }
}

export async function prepareClassFilm(ctx) {
  const {assets,read} = ctx;
  const inventory = withClassMedia(assets);
  await storeFilmMedia(ctx, {media:classMedia, movie:classMovie, parts:9, transfer});
  const name='1/introductions/index.html';
  for(const role of [0,1]){
    const id=inventory[name][role];
    const bytes=await introductionsDelivery({name,id},read,null);
    const previous=withM177Delivery(name,bytes,new URLSearchParams());
    const page=withClassFilm(name,previous);
    const html=page.toString('utf8');
    const players=[...html.matchAll(/<script data-class-film>([\s\S]*?)<\/script>/g)];
    if(players.length!==1||!html.includes('data-m175-player')||!page.equals(withClassFilm(name,page)))
      throw Error('Missing or repeated classroom player');
    new Script(players[0][1]);
    for(const file of [classMovie,classPoster]){
      if(inventory[file][role]!==classMedia[file]||!players[0][1].includes(file.split('/').pop()))
        throw Error('Mismatched classroom media mapping');
    }
  }
  console.log('Introductions p1-t3: verified film, poster and both player editions');
}

import { Script } from 'node:vm';
import { lamMedia, lamMovie, lamPoster, withLamFilm, withLamMedia } from '../lib/lam-film.mjs';
import { deliverLamSeven } from '../lib/lam-m172/lam-seven-delivery.mjs';
import { withM177Delivery } from '../lib/m177-delivery.mjs';
import { storeFilmMedia } from './prepare-class-film.mjs';

const transfer = 'arem-l03-dialogue-' + lamMedia[lamMovie].slice(0,12);

export async function prepareLamFilm(ctx) {
  const {assets,read} = ctx;
  const inventory = withLamMedia(assets);
  await storeFilmMedia(ctx, {media:lamMedia, movie:lamMovie, parts:17, transfer});
  const name = '1/lesson.html';
  const query = new URLSearchParams('lesson=3');
  for (const role of [0,1]) {
    const id = inventory[name][role];
    const original = await deliverLamSeven({name,id},read);
    const previous = withM177Delivery(name,original,query);
    const page = withLamFilm(name,previous,query);
    const html = page.toString('utf8');
    const players = [...html.matchAll(/<script data-lam-film>([\s\S]*?)<\/script>/g)];
    if (players.length!==1 || !html.includes('data-m175-player') || !page.equals(withLamFilm(name,page,query)))
      throw Error('Missing or repeated Lam player');
    if (!previous.equals(withLamFilm(name,previous,new URLSearchParams('lesson=4'))))
      throw Error('Lam film must be isolated from Alif');
    new Script(players[0][1]);
    for (const file of [lamMovie,lamPoster]) {
      if (inventory[file][role]!==lamMedia[file] || !players[0][1].includes(file.split('/').pop()))
        throw Error('Mismatched Lam media mapping');
    }
  }
  console.log('Lam p1-t3: verified film, poster and both player editions');
}

import {empty,glyph,song} from '../ui.js';
export function searchPage(){
  return '<form id="search-form" role="search" class="searchbox">'+glyph('search_24_regular')+'<input id="search-input" aria-label="Search songs or artists" maxlength="120" placeholder="Search songs or artists" type="search" autocomplete="off"><button type="submit" class="tonal">Search</button></form><div class="section-gap" id="search-results" aria-live="polite">'+empty('Search in Malayalam or English.')+'</div>';
}
export const searchResults = (items,query) => items.length?items.map(song).join(''):empty(query?'No songs matched in this catalog.':'Search in Malayalam or English.');
